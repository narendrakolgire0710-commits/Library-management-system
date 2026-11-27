// SMARTLIB
// Integrated C++ Backend
// PL + OOP + COA Assembly + Web

#include <winsock2.h>
#include <iostream>
#include <string>
#include <vector>

#include "Library.h"
#include "Member.h"
#include "COAService.h"
#include "StackQueueService.h"


extern "C"
long long add64(
    long long a,
    long long b
);

extern "C"
long long subtract64(
    long long a,
    long long b
);

extern "C"
long long multiply64(
    long long a,
    long long b
);

extern "C"
long long compare64(
    long long a,
    long long b
);

#pragma comment(lib, "ws2_32.lib")

using namespace std;

Library library;

string getParameter(
    const string& request,
    const string& key
) {

    string text = key + "=";

    size_t start =
        request.find(text);

    if (start == string::npos)
        return "";

    start += text.length();

    size_t end =
        request.find(
            "&",
            start
        );

    if (end == string::npos)
        end =
            request.find(
                " ",
                start
            );

    return request.substr(
        start,
        end - start
    );
}

string makeResponse(
    const string& body
) {

    return
        "HTTP/1.1 200 OK\r\n"
        "Content-Type: application/json\r\n"
        "Access-Control-Allow-Origin: *\r\n"
        "Access-Control-Allow-Methods: GET, POST, OPTIONS, PUT, DELETE\r\n"
        "Access-Control-Allow-Headers: *\r\n"
        "Access-Control-Max-Age: 86400\r\n"
        "Content-Length: "
        + to_string(body.length())
        + "\r\n\r\n"
        + body;
}

string booksJSON() {

    vector<Book> books =
        library.getBooks();

    string json = "[";

    for (
        int i = 0;
        i < (int)books.size();
        i++
    ) {

        json += "{";

        json +=
            "\"id\":"
            + to_string(
                books[i].getId()
            )
            + ",";

        json +=
            "\"title\":\""
            + books[i].getTitle()
            + "\",";

        json +=
            "\"author\":\""
            + books[i].getAuthor()
            + "\",";

        json +=
            "\"issued\":"
            + string(
                books[i].isIssued()
                ? "true"
                : "false"
            );

        json += "}";

        if (
            i <
            (int)books.size() - 1
        )
            json += ",";
    }

    json += "]";

    return json;
}

string membersJSON() {

    vector<Member> members = {

        Member(1, "Rahul"),
        Member(2, "Amit"),
        Member(3, "Priya"),
        Member(4, "Sneha")
    };

    string json = "[";

    for (
        int i = 0;
        i < (int)members.size();
        i++
    ) {

        json +=
            "{\"id\":"
            + to_string(
                members[i].getId()
            );

        json +=
            ",\"name\":\""
            + members[i].getName()
            + "\"}";

        if (
            i <
            (int)members.size() - 1
        )
            json += ",";
    }

    json += "]";

    return json;
}

int main() {

    WSADATA wsa;

    if (
        WSAStartup(
            MAKEWORD(2, 2),
            &wsa
        ) != 0
    ) {

        cout
            << "Winsock error."
            << endl;

        return 1;
    }

    SOCKET server =
        socket(
            AF_INET,
            SOCK_STREAM,
            0
        );

    sockaddr_in address{};

    address.sin_family =
        AF_INET;

    address.sin_port =
        htons(8080);

    address.sin_addr.s_addr =
        INADDR_ANY;

    bind(
        server,
        (sockaddr*)&address,
        sizeof(address)
    );

    listen(
        server,
        10
    );

    cout << endl;

    cout
        << "================================="
        << endl;

    cout
        << " SMARTLIB BACKEND"
        << endl;

    cout
        << " http://localhost:8080"
        << endl;

    cout
        << "================================="
        << endl;

    while (true) {

        SOCKET client =
            accept(
                server,
                nullptr,
                nullptr
            );

        char buffer[4096] = {};

        recv(
            client,
            buffer,
            sizeof(buffer) - 1,
            0
        );

        string request(
            buffer
        );

        string body =
            "{\"error\":\"unknown request\"}";

        // Handle CORS preflight OPTIONS requests
        if (
            request.find(
                "OPTIONS"
            )
            != string::npos
        ) {
            body = "{\"status\":\"ok\"}";
        }

        // Backend status
        else if (
            request.find(
                "/api/status"
            )
            != string::npos
        ) {

            body =
                "{\"status\":\"online\"}";
        }

        // Books
        else if (
            request.find(
                "GET /api/books"
            )
            != string::npos
        ) {

            body =
                booksJSON();
        }

        // Members
        else if (
            request.find(
                "GET /api/members"
            )
            != string::npos
        ) {

            body =
                membersJSON();
        }

        // Issue
        else if (
            request.find(
                "GET /api/issue"
            )
            != string::npos
        ) {

            int id =
                stoi(
                    getParameter(
                        request,
                        "id"
                    )
                );

            body =
                library.issueBook(id)
                ? "{\"success\":true}"
                : "{\"success\":false}";
        }

        // Return
        else if (
            request.find(
                "GET /api/return"
            )
            != string::npos
        ) {

            int id =
                stoi(
                    getParameter(
                        request,
                        "id"
                    )
                );

            body =
                library.returnBook(id)
                ? "{\"success\":true}"
                : "{\"success\":false}";
        }

        // COA
        else if (
            request.find(
                "GET /api/coa"
            )
            != string::npos
        ) {

            long long a =
                stoll(
                    getParameter(
                        request,
                        "a"
                    )
                );

            long long b =
                stoll(
                    getParameter(
                        request,
                        "b"
                    )
                );

            // These calculations
            // are done by Assembly.
            long long add =
                add64(a, b);

            long long sub =
                subtract64(a, b);

            long long mul =
                multiply64(a, b);

            long long cmp =
                compare64(a, b);

            body = "{";

            body +=
                "\"a\":"
                + to_string(a)
                + ",";

            body +=
                "\"b\":"
                + to_string(b)
                + ",";

            body +=
                "\"add\":"
                + to_string(add)
                + ",";

            body +=
                "\"subtract\":"
                + to_string(sub)
                + ",";

            body +=
                "\"multiply\":"
                + to_string(mul)
                + ",";

            body +=
                "\"compare\":"
                + to_string(cmp);

            body += "}";
        }

        // Stack (return history) and Queue (waitlist)
        else if (
            StackQueueService::handles(
                request
            )
        ) {

            body =
                StackQueueService::handle(
                    request
                );
        }

        // COA: Booth algorithm + string operations (Assembly)
        else if (
            COAService::handles(request)
        ) {

            body =
                COAService::handle(
                    request,
                    library
                );
        }

        // PL: Hashing (CO5)
        else if (
            request.find(
                "GET /api/hash"
            )
            != string::npos
        ) {
            const auto& ht = library.getHashTable();
            string idStr = getParameter(request, "id");
            if (!idStr.empty()) {
                int targetId = stoi(idStr);
                int comps = 0;
                int slot = ht.search(targetId, comps);
                body = "{";
                body += "\"target_id\":" + to_string(targetId) + ",";
                body += "\"found\":" + string(slot != -1 ? "true" : "false") + ",";
                body += "\"slot\":" + to_string(slot) + ",";
                body += "\"comparisons\":" + to_string(comps) + ",";
                if (slot != -1) {
                    const auto* entry = ht.getEntry(slot);
                    body += "\"title\":\"" + entry->title + "\",";
                    body += "\"author\":\"" + entry->author + "\",";
                }
                body += "\"time_complexity\":\"O(1) average\"";
                body += "}";
            } else {
                body = "{";
                body += "\"capacity\":" + to_string(ht.getCapacity()) + ",";
                body += "\"count\":" + to_string(ht.count()) + ",";
                body += "\"collisions\":" + to_string(ht.getCollisions()) + ",";
                body += "\"load_factor\":" + to_string(ht.getLoadFactor()) + ",";
                body += "\"slots\":[";
                bool first = true;
                for (int i = 0; i < ht.getCapacity(); ++i) {
                    const auto* e = ht.getEntry(i);
                    if (e && e->status == HashTableLibrary::OCCUPIED) {
                        if (!first) body += ",";
                        first = false;
                        body += "{\"slot\":" + to_string(i) + ",\"id\":" + to_string(e->id)
                             + ",\"title\":\"" + e->title + "\",\"author\":\"" + e->author + "\"}";
                    }
                }
                body += "]}";
            }
        }

        // Integration information
        else if (
            request.find(
                "GET /api/integration"
            )
            != string::npos
        ) {

            body = "{";

            body +=
                "\"programming_lab\":"
                "\"Array + Linked List + Hash Table (CO5 - O(1) Lookup)\",";

            body +=
                "\"oop\":"
                "\"Classes + Inheritance + Polymorphism + Custom Exceptions + Templates + STL + Move Utility + Type Casting\",";

            body +=
                "\"coa\":"
                "\"64-bit NASM Assembly: Hardwired/Microprogrammed Control Unit + ALU + Booth Multiplier + String Operations\",";

            body +=
                "\"graphics\":"
                "\"OpenGL Library Shelf\"";

            body += "}";
        }

        string result =
            makeResponse(body);

        send(
            client,
            result.c_str(),
            (int)result.length(),
            0
        );

        closesocket(client);
    }

    closesocket(server);

    WSACleanup();

    

    return 0;
}