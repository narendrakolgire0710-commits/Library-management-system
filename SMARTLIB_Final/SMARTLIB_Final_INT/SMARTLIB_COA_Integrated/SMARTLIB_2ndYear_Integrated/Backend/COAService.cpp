#include "COAService.h"

#include <cctype>
#include <cstdio>
#include <map>
#include <vector>



#ifndef COA_CALL
#define COA_CALL
#endif

extern "C"
{
    long long COA_CALL multiply64(long long a, long long b);
    long long COA_CALL controlUnit(long long opcode);
    long long COA_CALL controlUnitCycle(long long opcode, long long step);
    long long COA_CALL pipelineCycles(long long numInstructions, long long stallCycles);
    long long COA_CALL pipelineDetectHazard(long long destReg, long long srcReg1, long long srcReg2, long long forwardingEnabled);
    long long COA_CALL pipelineStageAt(long long instr, long long tick);   // pipeline.asm

    // Booth's algorithm
    long long COA_CALL boothMultiply64(long long m, long long q,
                                       long long* high,
                                       long long* trace);

    // String operations
    long long COA_CALL strLength64(const char* s);
    long long COA_CALL strCopy64(char* dst, const char* src);
    long long COA_CALL strCompare64(const char* a, const char* b);
    long long COA_CALL strReverse64(char* s);
    long long COA_CALL strToUpper64(char* s);
    long long COA_CALL strFind64(const char* text, const char* pattern);
    long long COA_CALL strCountChar64(const char* s, long long ch);
}

using namespace std;

namespace
{
    // control unit opcodes (COA/control_unit.asm)
    const long long OP_ADD    = 1;
    const long long OP_SUB    = 2;
    const long long OP_MUL    = 3;
    const long long OP_CMP    = 4;
    const long long OP_BOOTH  = 5;
    const long long OP_STRING = 6;
    const long long OP_LOAD   = 7;
    const long long OP_STORE  = 8;
    const long long OP_BRANCH = 9;
    const long long OP_HASH   = 10;

    const size_t MAX_TEXT = 200;

    // -------------------------------------------------
    // Request parsing
    // -------------------------------------------------

    string urlDecode(const string& in)
    {
        string out;

        for (size_t i = 0; i < in.size(); i++)
        {
            if (in[i] == '+')
            {
                out += ' ';
            }
            else if (in[i] == '%' && i + 2 < in.size() &&
                     isxdigit((unsigned char)in[i + 1]) &&
                     isxdigit((unsigned char)in[i + 2]))
            {
                int value = stoi(in.substr(i + 1, 2), nullptr, 16);

                // a NULL byte would cut the C string short
                if (value != 0)
                    out += (char)value;

                i += 2;
            }
            else
            {
                out += in[i];
            }
        }

        return out;
    }

    // "GET /api/x?a=1&b=2 HTTP/1.1"  ->  path, query map
    void parseTarget(const string& request,
                     string& path,
                     map<string, string>& query)
    {
        path.clear();
        query.clear();

        if (request.compare(0, 4, "GET ") != 0)
            return;

        size_t end = request.find(' ', 4);

        if (end == string::npos)
            return;

        string target = request.substr(4, end - 4);

        size_t q = target.find('?');

        path = target.substr(0, q);

        if (q == string::npos)
            return;

        string rest = target.substr(q + 1);

        size_t pos = 0;

        while (pos <= rest.size())
        {
            size_t amp = rest.find('&', pos);

            if (amp == string::npos)
                amp = rest.size();

            string pair = rest.substr(pos, amp - pos);

            size_t eq = pair.find('=');

            if (eq != string::npos)
            {
                query[urlDecode(pair.substr(0, eq))] =
                    urlDecode(pair.substr(eq + 1));
            }

            pos = amp + 1;
        }
    }

    bool parseNumber(const string& text, long long& value)
    {
        if (text.empty())
            return false;

        try
        {
            size_t used = 0;
            value = stoll(text, &used);
            return used == text.size();
        }
        catch (...)
        {
            return false;
        }
    }

    // -------------------------------------------------
    // JSON helpers
    // -------------------------------------------------

    string jsonEscape(const string& in)
    {
        string out;

        for (unsigned char c : in)
        {
            switch (c)
            {
            case '"':  out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\n': out += "\\n";  break;
            case '\r': out += "\\r";  break;
            case '\t': out += "\\t";  break;
            default:
                if (c < 0x20)
                {
                    char buf[8];
                    snprintf(buf, sizeof(buf), "\\u%04x", c);
                    out += buf;
                }
                else
                {
                    out += (char)c;
                }
            }
        }

        return out;
    }

    string quoted(const string& in)
    {
        return "\"" + jsonEscape(in) + "\"";
    }

    string errorJSON(const string& message)
    {
        return "{\"error\":" + quoted(message) + "}";
    }

    string boolText(bool b)
    {
        return b ? "true" : "false";
    }

    string int128ToString(__int128 v)
    {
        if (v == 0)
            return "0";

        bool negative = v < 0;

        unsigned __int128 u =
            negative ? (unsigned __int128)(-(v + 1)) + 1
                     : (unsigned __int128)v;

        string digits;

        while (u > 0)
        {
            digits += (char)('0' + (int)(u % 10));
            u /= 10;
        }

        if (negative)
            digits += '-';

        return string(digits.rbegin(), digits.rend());
    }

    string hex64(long long v)
    {
        char buf[24];
        snprintf(buf, sizeof(buf), "0x%016llX", (unsigned long long)v);
        return buf;
    }

    // control signals returned by controlUnit()
    string controlJSON(long long opcode)
    {
        long long word = controlUnit(opcode);

        char hexBuf[16];
        snprintf(hexBuf, sizeof(hexBuf), "0x%04llX", word);

        string json = "{";
        json += "\"opcode\":" + to_string(opcode) + ",";
        json += "\"word\":" + to_string(word) + ",";
        json += "\"word_hex\":" + quoted(hexBuf) + ",";
        json += "\"reg_read\":"   + boolText(word & 1) + ",";
        json += "\"alu_enable\":" + boolText(word & 2) + ",";
        json += "\"reg_write\":"  + boolText(word & 4) + ",";
        json += "\"flag_write\":" + boolText(word & 8) + ",";
        json += "\"mem_read\":"   + boolText(word & 16) + ",";
        json += "\"mem_write\":"  + boolText(word & 32) + ",";
        json += "\"branch\":"     + boolText(word & 64) + ",";
        json += "\"pc_write\":"   + boolText(word & 128);
        json += "}";

        return json;
    }

    string controlUnitFullJSON(const map<string, string>& query)
    {
        long long op = 1;
        auto it = query.find("opcode");
        if (it != query.end())
        {
            parseNumber(it->second, op);
            if (op < 1 || op > 10) op = 1;
        }

        const char* opNames[] = {
            "UNKNOWN", "ADD", "SUB", "MUL", "CMP", "BOOTH",
            "STRING", "LOAD", "STORE", "BRANCH", "HASH"
        };
        const char* opDescs[] = {
            "",
            "64-bit Integer Addition with status flag updates",
            "64-bit Integer Subtraction with status flag updates",
            "64-bit Signed Multiplication via hardware ALU",
            "64-bit Arithmetic Comparison (Updates ZF/SF/CF, no register writeback)",
            "Booth's Algorithm Multiplier (Iterative shift-and-add/sub)",
            "String Processing Unit (REPNE SCASB, LODSB, STOSB, CMPSB)",
            "Memory Load: Read data from memory address into register",
            "Memory Store: Write register data into target memory address",
            "Conditional Branch / Jump: Evaluates condition and updates PC",
            "Hash Table Bucket Resolution: Modulo hash & probe in memory"
        };

        long long word = controlUnit(op);
        char hexBuf[16];
        snprintf(hexBuf, sizeof(hexBuf), "0x%04llX", word);

        string json = "{";
        json += "\"opcode\":" + to_string(op) + ",";
        json += "\"name\":" + quoted(opNames[op]) + ",";
        json += "\"description\":" + quoted(opDescs[op]) + ",";
        json += "\"word\":" + to_string(word) + ",";
        json += "\"word_hex\":" + quoted(hexBuf) + ",";
        json += "\"signals\":{";
        json += "\"reg_read\":"   + boolText(word & 1) + ",";
        json += "\"alu_enable\":" + boolText(word & 2) + ",";
        json += "\"reg_write\":"  + boolText(word & 4) + ",";
        json += "\"flag_write\":" + boolText(word & 8) + ",";
        json += "\"mem_read\":"   + boolText(word & 16) + ",";
        json += "\"mem_write\":"  + boolText(word & 32) + ",";
        json += "\"branch\":"     + boolText(word & 64) + ",";
        json += "\"pc_write\":"   + boolText(word & 128);
        json += "},";

        // Cycles breakdown T1 to T5
        json += "\"cycles\":[";
        const char* cycleNames[] = {"", "T1 (Fetch)", "T2 (Decode)", "T3 (Execute)", "T4 (Memory)", "T5 (Writeback)"};
        const char* cycleMicroOps[11][6] = {
            {"", "", "", "", "", ""},
            {"", "MAR <- PC, Read Mem, PC <- PC + 4", "IR <- MDR, CU Decodes Opcode", "ALU <- Reg[Rs] + Reg[Rt], Set Flags", "No memory access", "Reg[Rd] <- ALU Out"},
            {"", "MAR <- PC, Read Mem, PC <- PC + 4", "IR <- MDR, CU Decodes Opcode", "ALU <- Reg[Rs] - Reg[Rt], Set Flags", "No memory access", "Reg[Rd] <- ALU Out"},
            {"", "MAR <- PC, Read Mem, PC <- PC + 4", "IR <- MDR, CU Decodes Opcode", "ALU <- Reg[Rs] * Reg[Rt], Set Flags", "No memory access", "Reg[Rd] <- ALU Out"},
            {"", "MAR <- PC, Read Mem, PC <- PC + 4", "IR <- MDR, CU Decodes Opcode", "ALU <- Reg[Rs] - Reg[Rt], Set Flags", "No memory access", "No register writeback"},
            {"", "MAR <- PC, Read Mem, PC <- PC + 4", "IR <- MDR, CU Decodes Opcode", "Booth Shift-and-Add/Sub in A:Q:Q-1", "No memory access", "Reg[Rd] <- Product Low/High"},
            {"", "MAR <- PC, Read Mem, PC <- PC + 4", "IR <- MDR, CU Decodes Opcode", "Reg[RSI]/Reg[RDI] Pointer Setup", "MDR <- Mem[RSI], String Op", "Reg[RDI] <- Result/Advance"},
            {"", "MAR <- PC, Read Mem, PC <- PC + 4", "IR <- MDR, CU Decodes Opcode", "ALU computes Effective Address", "MDR <- Mem[Effective Address]", "Reg[Rt] <- MDR"},
            {"", "MAR <- PC, Read Mem, PC <- PC + 4", "IR <- MDR, CU Decodes Opcode", "ALU computes Effective Address", "Mem[Effective Address] <- Reg[Rt]", "No register writeback"},
            {"", "MAR <- PC, Read Mem, PC <- PC + 4", "IR <- MDR, CU Decodes Opcode", "ALU evaluates Branch Condition", "Target address computed", "PC <- Target Address if condition met"},
            {"", "MAR <- PC, Read Mem, PC <- PC + 4", "IR <- MDR, CU Decodes Opcode", "ALU computes Hash = ID % TableSize", "MDR <- Mem[HashSlot], Check slot", "Reg[Rd] <- Slot Data / Linear Probe"}
        };

        for (int c = 1; c <= 5; ++c)
        {
            long long cycleWord = controlUnitCycle(op, c);
            char cHex[16];
            snprintf(cHex, sizeof(cHex), "0x%04llX", cycleWord);

            json += "{";
            json += "\"step\":" + to_string(c) + ",";
            json += "\"name\":" + quoted(cycleNames[c]) + ",";
            json += "\"word\":" + to_string(cycleWord) + ",";
            json += "\"word_hex\":" + quoted(cHex) + ",";
            json += "\"micro_op\":" + quoted(cycleMicroOps[op][c]) + ",";
            json += "\"signals\":{";
            json += "\"reg_read\":"   + boolText(cycleWord & 1) + ",";
            json += "\"alu_enable\":" + boolText(cycleWord & 2) + ",";
            json += "\"reg_write\":"  + boolText(cycleWord & 4) + ",";
            json += "\"flag_write\":" + boolText(cycleWord & 8) + ",";
            json += "\"mem_read\":"   + boolText(cycleWord & 16) + ",";
            json += "\"mem_write\":"  + boolText(cycleWord & 32) + ",";
            json += "\"branch\":"     + boolText(cycleWord & 64) + ",";
            json += "\"pc_write\":"   + boolText(cycleWord & 128);
            json += "}";
            json += "}";
            if (c < 5) json += ",";
        }
        json += "],";

        json += "\"all_opcodes\":[";
        for (int i = 1; i <= 10; ++i)
        {
            json += "{\"id\":" + to_string(i) + ",\"name\":" + quoted(opNames[i]) + "}";
            if (i < 10) json += ",";
        }
        json += "]";

        json += "}";
        return json;
    }

    // -------------------------------------------------
    // /api/pipeline  (CO4: 5-Stage Instruction Pipelining)
    // -------------------------------------------------

    string pipelineSimulationJSON(const map<string, string>& query)
    {
        string mode = "ideal";
        auto it = query.find("mode");
        if (it != query.end()) mode = it->second;

        // Assembly calls
        long long nInstructions = 5;
        long long stallCycles = 0;
        long long hazardType = 0;

        if (mode == "hazard_stall")
        {
            // RAW hazard on R1 between I1 and I2, forwarding disabled (0) -> returns 2 stalls
            hazardType = pipelineDetectHazard(1, 1, 5, 0);
            stallCycles = (hazardType == 2) ? 2 : 0;
        }
        else if (mode == "hazard_forward")
        {
            // RAW hazard on R1 between I1 and I2, forwarding enabled (1) -> returns 1 (hazard resolved, 0 stalls)
            hazardType = pipelineDetectHazard(1, 1, 5, 1);
            stallCycles = 0;
        }
        else if (mode == "branch")
        {
            nInstructions = 6;
            stallCycles = 2; // 2 branch penalty flush cycles
        }

        long long totalCycles = pipelineCycles(nInstructions, stallCycles);
        long long nonPipelinedCycles = nInstructions * 5;
        double speedup = (totalCycles > 0) ? ((double)nonPipelinedCycles / totalCycles) : 1.0;
        double efficiency = (speedup / 5.0) * 100.0;
        double cpi = (nInstructions > 0) ? ((double)totalCycles / nInstructions) : 1.0;

        string json = "{";
        json += "\"mode\":" + quoted(mode) + ",";
        json += "\"num_instructions\":" + to_string(nInstructions) + ",";
        json += "\"pipeline_stages\":5,";
        json += "\"stage_names\":[\"IF (Instruction Fetch)\",\"ID (Instruction Decode)\",\"EX (Execute / ALU)\",\"MEM (Memory Access)\",\"WB (Writeback)\"],";
        json += "\"total_cycles\":" + to_string(totalCycles) + ",";
        json += "\"non_pipelined_cycles\":" + to_string(nonPipelinedCycles) + ",";
        json += "\"stall_cycles\":" + to_string(stallCycles) + ",";
        json += "\"speedup\":" + to_string(speedup) + ",";
        json += "\"efficiency_pct\":" + to_string(efficiency) + ",";
        json += "\"cpi\":" + to_string(cpi) + ",";
        json += "\"has_hazard\":" + boolText(hazardType > 0 || mode == "branch") + ",";

        // Technical notes and description
        if (mode == "hazard_stall") {
            json += "\"title\":\"Data Hazard (RAW) without Forwarding (Stalls / Bubbles)\",";
            json += "\"description\":\"Instruction I2 requires register R1 which is written by I1 in cycle 5 (WB). Without operand forwarding hardware, the pipeline must insert 2 stall bubbles in cycles 3 and 4.\",";
            json += "\"hazard_note\":\"RAW Hazard detected on R1 by assembly function pipelineDetectHazard(1,1,5,0) -> 2 stalls inserted.\",";
        } else if (mode == "hazard_forward") {
            json += "\"title\":\"Data Hazard (RAW) with Operand Forwarding (Bypassing)\",";
            json += "\"description\":\"Hardware Forwarding Unit detects dependency on R1 and routes ALU result directly from EX/MEM inter-stage register to ALU input of I2 at cycle 4. Stalls are completely eliminated!\",";
            json += "\"hazard_note\":\"Forwarding enabled via assembly function pipelineDetectHazard(1,1,5,1) -> 0 stalls, ideal 9-cycle speedup maintained.\",";
        } else if (mode == "branch") {
            json += "\"title\":\"Control Hazard / Branch Prediction (Pipeline Flush)\",";
            json += "\"description\":\"Branch instruction I3 evaluates branch condition in EX stage (cycle 5). Branch taken causes pre-fetched instructions I4 and I5 to be flushed from IF/ID stages (2-cycle branch penalty).\",";
            json += "\"hazard_note\":\"2-cycle branch penalty incurred. Execution resumes at target label in cycle 6.\",";
        } else {
            json += "\"title\":\"Ideal 5-Stage Instruction Pipeline (No Hazards)\",";
            json += "\"description\":\"Standard linear pipeline where 1 instruction enters every clock cycle. Maximum throughput of 1 instruction per cycle achieved with theoretical speedup of 2.78x.\",";
            json += "\"hazard_note\":\"Ideal execution: k + (n - 1) = 5 + (5 - 1) = 9 clock cycles.\",";
        }

        // Instructions and Space-Time Diagram Matrix
        json += "\"instructions\":[";
        if (mode == "hazard_stall") {
            json += "{\"id\":\"I1\",\"code\":\"ADD R1, R2, R3\",\"desc\":\"Computes R1 <- R2 + R3 (Writeback at cycle 5)\",\"grid\":[\"IF\",\"ID\",\"EX\",\"MEM\",\"WB\",\"-\",\"-\",\"-\",\"-\",\"-\",\"-\"]},";
            json += "{\"id\":\"I2\",\"code\":\"SUB R4, R1, R5\",\"desc\":\"Depends on R1 (RAW Hazard) -> Stalls in cycles 3-4\",\"grid\":[\"-\",\"IF\",\"STALL\",\"STALL\",\"ID\",\"EX\",\"MEM\",\"WB\",\"-\",\"-\",\"-\"]},";
            json += "{\"id\":\"I3\",\"code\":\"MUL R6, R7, R8\",\"desc\":\"Delayed due to I2 stall\",\"grid\":[\"-\",\"-\",\"STALL\",\"STALL\",\"IF\",\"ID\",\"EX\",\"MEM\",\"WB\",\"-\",\"-\"]},";
            json += "{\"id\":\"I4\",\"code\":\"LOAD R9, [1000]\",\"desc\":\"Memory load operation\",\"grid\":[\"-\",\"-\",\"-\",\"-\",\"-\",\"IF\",\"ID\",\"EX\",\"MEM\",\"WB\",\"-\"]},";
            json += "{\"id\":\"I5\",\"code\":\"STORE [2000], R9\",\"desc\":\"Memory store operation\",\"grid\":[\"-\",\"-\",\"-\",\"-\",\"-\",\"-\",\"IF\",\"ID\",\"EX\",\"MEM\",\"WB\"]}";
        } else if (mode == "hazard_forward") {
            json += "{\"id\":\"I1\",\"code\":\"ADD R1, R2, R3\",\"desc\":\"Computes R1 <- R2 + R3 (Forwarded at cycle 4 EX)\",\"grid\":[\"IF\",\"ID\",\"EX\",\"MEM\",\"WB\",\"-\",\"-\",\"-\",\"-\"]},";
            json += "{\"id\":\"I2\",\"code\":\"SUB R4, R1, R5\",\"desc\":\"Receives forwarded R1 directly from EX/MEM stage!\",\"grid\":[\"-\",\"IF\",\"ID\",\"EX*\",\"MEM\",\"WB\",\"-\",\"-\",\"-\"]},";
            json += "{\"id\":\"I3\",\"code\":\"MUL R6, R7, R8\",\"desc\":\"Independent multiplication\",\"grid\":[\"-\",\"-\",\"IF\",\"ID\",\"EX\",\"MEM\",\"WB\",\"-\",\"-\"]},";
            json += "{\"id\":\"I4\",\"code\":\"LOAD R9, [1000]\",\"desc\":\"Memory load operation\",\"grid\":[\"-\",\"-\",\"-\",\"IF\",\"ID\",\"EX\",\"MEM\",\"WB\",\"-\"]},";
            json += "{\"id\":\"I5\",\"code\":\"STORE [2000], R9\",\"desc\":\"Memory store operation\",\"grid\":[\"-\",\"-\",\"-\",\"-\",\"IF\",\"ID\",\"EX\",\"MEM\",\"WB\"]}";
        } else if (mode == "branch") {
            json += "{\"id\":\"I1\",\"code\":\"ADD R1, R2, R3\",\"desc\":\"Arithmetic operation\",\"grid\":[\"IF\",\"ID\",\"EX\",\"MEM\",\"WB\",\"-\",\"-\",\"-\",\"-\",\"-\",\"-\"]},";
            json += "{\"id\":\"I2\",\"code\":\"CMP R1, 0\",\"desc\":\"Compares R1 with 0 (Sets Zero Flag)\",\"grid\":[\"-\",\"IF\",\"ID\",\"EX\",\"MEM\",\"WB\",\"-\",\"-\",\"-\",\"-\",\"-\"]},";
            json += "{\"id\":\"I3\",\"code\":\"BEQ Target\",\"desc\":\"Branch condition evaluated in EX stage (cycle 5)\",\"grid\":[\"-\",\"-\",\"IF\",\"ID\",\"EX\",\"MEM\",\"WB\",\"-\",\"-\",\"-\",\"-\"]},";
            json += "{\"id\":\"I4\",\"code\":\"SUB R4, R5, R6\",\"desc\":\"[FLUSHED] Pre-fetched fall-through instruction\",\"grid\":[\"-\",\"-\",\"-\",\"IF\",\"FLUSH\",\"-\",\"-\",\"-\",\"-\",\"-\",\"-\"]},";
            json += "{\"id\":\"I5\",\"code\":\"MUL R7, R8, R9\",\"desc\":\"[FLUSHED] Pre-fetched fall-through instruction\",\"grid\":[\"-\",\"-\",\"-\",\"-\",\"FLUSH\",\"-\",\"-\",\"-\",\"-\",\"-\",\"-\"]},";
            json += "{\"id\":\"I6\",\"code\":\"LOAD R10, [Target]\",\"desc\":\"Branch target instruction fetched at cycle 6\",\"grid\":[\"-\",\"-\",\"-\",\"-\",\"-\",\"IF\",\"ID\",\"EX\",\"MEM\",\"WB\",\"-\"]}";
        } else {
            // Ideal run: every stage is worked out by assembly (pipeline.asm: pipelineStageAt)
            const char* codes[5] = { "ADD R1, R2, R3", "SUB R4, R5, R6", "MUL R7, R8, R9", "LOAD R10, [1000]", "STORE [2000], R10" };
            const char* descs[5] = { "Integer Addition: R1 <- R2 + R3", "Integer Subtraction: R4 <- R5 - R6", "Integer Multiplication: R7 <- R8 * R9", "Data Memory Read: R10 <- Mem[1000]", "Data Memory Write: Mem[2000] <- R10" };
            const char* stageName[6] = { "-", "IF", "ID", "EX", "MEM", "WB" };
            for (int i = 1; i <= 5; ++i)
            {
                if (i > 1) json += ",";
                json += "{\"id\":\"I" + to_string(i) + "\",\"code\":" + quoted(codes[i - 1]) + ",\"desc\":" + quoted(descs[i - 1]) + ",\"grid\":[";
                for (int c = 1; c <= totalCycles; ++c)
                {
                    if (c > 1) json += ",";
                    json += "\"" + string(stageName[pipelineStageAt(i, c)]) + "\"";
                }
                json += "]}";
            }
        }
        json += "],";

        // Inter-stage pipeline registers status per clock cycle
        json += "\"cycles_detail\":[";
        for (int c = 1; c <= totalCycles; ++c)
        {
            if (c > 1) json += ",";
            json += "{";
            json += "\"cycle\":" + to_string(c) + ",";
            json += "\"if_id\":" + quoted("IR: Buffer @ PC+" + to_string(c * 4)) + ",";
            json += "\"id_ex\":" + quoted("Control Bits & Operands") + ",";
            json += "\"ex_mem\":" + quoted("ALU Out / Effective Addr") + ",";
            json += "\"mem_wb\":" + quoted("Memory Data / Reg Write") ;
            json += "}";
        }
        json += "]";

        json += "}";
        return json;
    }

    // -------------------------------------------------
    // /api/booth
    // -------------------------------------------------

    string boothJSON(const map<string, string>& query)
    {
        long long a = 0, b = 0;

        auto ia = query.find("a");
        auto ib = query.find("b");

        if (ia == query.end() || ib == query.end() ||
            !parseNumber(ia->second, a) ||
            !parseNumber(ib->second, b))
        {
            return errorJSON(
                "give two whole numbers: /api/booth?a=7&b=-3");
        }

        long long high = 0;
        long long trace[64 * 3] = {};

        // ---- Booth's algorithm (assembly) ----
        long long low = boothMultiply64(a, b, &high, trace);

        __int128 product =
            ((__int128)high << 64) |
            (__int128)(unsigned long long)low;

        // cross-check with the ordinary imul instruction
        bool matches = (low == multiply64(a, b));

        string json = "{";

        json += "\"algorithm\":\"Booth\",";
        json += "\"a\":" + quoted(to_string(a)) + ",";
        json += "\"b\":" + quoted(to_string(b)) + ",";
        json += "\"product\":" + quoted(int128ToString(product)) + ",";
        json += "\"high\":" + quoted(to_string(high)) + ",";
        json += "\"low\":" + quoted(to_string(low)) + ",";
        json += "\"matches_imul\":" + boolText(matches) + ",";
        json += "\"control\":" + controlJSON(OP_BOOTH) + ",";

        // ---- every step of the algorithm ----
        int additions = 0;
        int subtractions = 0;

        string steps = "[";

        long long prevQ = b;
        long long prevQm1 = 0;

        for (int i = 0; i < 64; i++)
        {
            int q0 = (int)(prevQ & 1);
            int qm1 = (int)(prevQm1 & 1);

            string op = "no change";

            if (q0 == 1 && qm1 == 0)
            {
                op = "A = A - M";
                subtractions++;
            }
            else if (q0 == 0 && qm1 == 1)
            {
                op = "A = A + M";
                additions++;
            }

            long long A = trace[i * 3];
            long long Q = trace[i * 3 + 1];
            long long Qm1 = trace[i * 3 + 2];

            if (i > 0)
                steps += ",";

            steps += "{";
            steps += "\"step\":" + to_string(i + 1) + ",";
            steps += "\"pair\":\"" + to_string(q0) + to_string(qm1) + "\",";
            steps += "\"op\":" + quoted(op) + ",";
            steps += "\"A\":" + quoted(hex64(A)) + ",";
            steps += "\"Q\":" + quoted(hex64(Q)) + ",";
            steps += "\"q_1\":" + to_string(Qm1);
            steps += "}";

            prevQ = Q;
            prevQm1 = Qm1;
        }

        steps += "]";

        json += "\"additions\":" + to_string(additions) + ",";
        json += "\"subtractions\":" + to_string(subtractions) + ",";
        json += "\"steps\":" + steps;

        json += "}";

        return json;
    }

    // -------------------------------------------------
    // /api/fine   (late fee = days x rate, by Booth)
    // -------------------------------------------------

    string fineJSON(const map<string, string>& query)
    {
        long long days = 0, rate = 0;

        auto id = query.find("days");
        auto ir = query.find("rate");

        if (id == query.end() || ir == query.end() ||
            !parseNumber(id->second, days) ||
            !parseNumber(ir->second, rate))
        {
            return errorJSON(
                "give days and rate: /api/fine?days=5&rate=2");
        }

        const long long LIMIT = 1000000000LL;

        if (days < 0 || rate < 0 || days > LIMIT || rate > LIMIT)
        {
            return errorJSON(
                "days and rate must be between 0 and 1000000000");
        }

        long long high = 0;

        long long fine = boothMultiply64(days, rate, &high, nullptr);

        string json = "{";

        json += "\"days\":" + to_string(days) + ",";
        json += "\"rate_per_day\":" + to_string(rate) + ",";
        json += "\"fine\":" + to_string(fine) + ",";
        json += "\"computed_by\":\"Booth's algorithm (assembly)\",";
        json += "\"control\":" + controlJSON(OP_BOOTH);

        json += "}";

        return json;
    }

    // -------------------------------------------------
    // text must be plain ASCII (reverse works on bytes)
    // -------------------------------------------------

    bool plainText(const string& text)
    {
        for (unsigned char c : text)
        {
            if (c < 0x20 || c > 0x7E)
                return false;
        }

        return true;
    }

    // -------------------------------------------------
    // /api/strings
    // -------------------------------------------------

    string stringsJSON(const map<string, string>& query)
    {
        auto is = query.find("s");

        if (is == query.end() || is->second.empty())
            return errorJSON("give a text: /api/strings?s=Hello");

        string text = is->second;

        if (text.size() > MAX_TEXT)
            return errorJSON("text is too long (max 200 characters)");

        if (!plainText(text))
            return errorJSON("use plain English letters, digits and symbols");

        // working buffers
        vector<char> original(text.size() + 1);
        vector<char> copy(text.size() + 1);
        vector<char> upper(text.size() + 1);
        vector<char> reversed(text.size() + 1);

        strCopy64(original.data(), text.c_str());

        long long length = strLength64(original.data());

        long long copied = strCopy64(copy.data(), original.data());

        strCopy64(upper.data(), original.data());
        long long changed = strToUpper64(upper.data());

        strCopy64(reversed.data(), original.data());
        strReverse64(reversed.data());

        long long same = strCompare64(original.data(), copy.data());

        // palindrome: upper case text == its reverse
        vector<char> upperReversed(text.size() + 1);

        strCopy64(upperReversed.data(), upper.data());
        strReverse64(upperReversed.data());

        bool palindrome =
            strCompare64(upper.data(), upperReversed.data()) == 0;

        string json = "{";

        json += "\"input\":" + quoted(text) + ",";
        json += "\"length\":" + to_string(length) + ",";
        json += "\"copy\":" + quoted(copy.data()) + ",";
        json += "\"copied\":" + to_string(copied) + ",";
        json += "\"compare_with_copy\":" + to_string(same) + ",";
        json += "\"upper\":" + quoted(upper.data()) + ",";
        json += "\"letters_changed\":" + to_string(changed) + ",";
        json += "\"reversed\":" + quoted(reversed.data()) + ",";
        json += "\"palindrome\":" + boolText(palindrome);

        // ---- count a character ----
        auto ic = query.find("c");

        if (ic != query.end() && !ic->second.empty())
        {
            char ch = ic->second[0];

            long long count =
                strCountChar64(original.data(), (unsigned char)ch);

            json += ",\"count\":{";
            json += "\"char\":" + quoted(string(1, ch)) + ",";
            json += "\"times\":" + to_string(count);
            json += "}";
        }

        // ---- find a pattern / compare with another text ----
        auto it = query.find("t");

        if (it != query.end() && !it->second.empty())
        {
            string other = it->second;

            if (other.size() > MAX_TEXT || !plainText(other))
                return errorJSON("second text is not valid");

            long long index =
                strFind64(original.data(), other.c_str());

            long long order =
                strCompare64(original.data(), other.c_str());

            json += ",\"other\":{";
            json += "\"text\":" + quoted(other) + ",";
            json += "\"found_at\":" + to_string(index) + ",";
            json += "\"compare\":" + to_string(order);
            json += "}";
        }

        json += ",\"control\":" + controlJSON(OP_STRING);

        json += "}";

        return json;
    }

    // -------------------------------------------------
    // /api/search   (assembly upper-case + substring find)
    // -------------------------------------------------

    // returns the position of query inside value (case ignored)
    long long findIgnoreCase(const string& value, const string& pattern)
    {
        vector<char> a(value.size() + 1);
        vector<char> b(pattern.size() + 1);

        strCopy64(a.data(), value.c_str());
        strCopy64(b.data(), pattern.c_str());

        strToUpper64(a.data());
        strToUpper64(b.data());

        return strFind64(a.data(), b.data());
    }

    string searchJSON(const map<string, string>& query,
                      const Library& library)
    {
        auto iq = query.find("q");

        if (iq == query.end() || iq->second.empty())
            return errorJSON("give a search word: /api/search?q=data");

        string word = iq->second;

        if (word.size() > MAX_TEXT || !plainText(word))
            return errorJSON("search word is not valid");

        vector<Book> books = library.getBooks();

        string results = "[";
        int found = 0;

        for (const Book& book : books)
        {
            long long inTitle = findIgnoreCase(book.getTitle(), word);
            long long inAuthor = findIgnoreCase(book.getAuthor(), word);

            if (inTitle < 0 && inAuthor < 0)
                continue;

            if (found > 0)
                results += ",";

            results += "{";
            results += "\"id\":" + to_string(book.getId()) + ",";
            results += "\"title\":" + quoted(book.getTitle()) + ",";
            results += "\"author\":" + quoted(book.getAuthor()) + ",";
            results += "\"issued\":" + boolText(book.isIssued()) + ",";
            results += "\"matched_in\":" +
                       quoted(inTitle >= 0 ? "title" : "author") + ",";
            results += "\"position\":" +
                       to_string(inTitle >= 0 ? inTitle : inAuthor);
            results += "}";

            found++;
        }

        results += "]";

        string json = "{";

        json += "\"query\":" + quoted(word) + ",";
        json += "\"count\":" + to_string(found) + ",";
        json += "\"results\":" + results + ",";
        json += "\"control\":" + controlJSON(OP_STRING);

        json += "}";

        return json;
    }
}

// =====================================================
// PUBLIC INTERFACE
// =====================================================

bool COAService::handles(const string& request)
{
    string path;
    map<string, string> query;

    parseTarget(request, path, query);

    return path == "/api/booth"
        || path == "/api/fine"
        || path == "/api/strings"
        || path == "/api/search"
        || path == "/api/control_unit"
        || path == "/api/control"
        || path == "/api/pipeline";
}

string COAService::handle(const string& request,
                          const Library& library)
{
    string path;
    map<string, string> query;

    parseTarget(request, path, query);

    if (path == "/api/booth")
        return boothJSON(query);

    if (path == "/api/fine")
        return fineJSON(query);

    if (path == "/api/strings")
        return stringsJSON(query);

    if (path == "/api/search")
        return searchJSON(query, library);

    if (path == "/api/control_unit" || path == "/api/control")
        return controlUnitFullJSON(query);

    if (path == "/api/pipeline")
        return pipelineSimulationJSON(query);

    return errorJSON("unknown COA request");
}
