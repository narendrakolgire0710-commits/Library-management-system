/* =========================================
   SMARTLIB FRONTEND
   ========================================= */

const API =
    "http://localhost:8080";


/* =========================================
   DATA
   ========================================= */

let books = [];

let members = [];


/* =========================================
   PAGE REFERENCES
   ========================================= */

const pages = {

    dashboard:
        document.getElementById(
            "dashboardPage"
        ),

    books:
        document.getElementById(
            "booksPage"
        ),

    members:
        document.getElementById(
            "membersPage"
        ),

    circulation:
        document.getElementById(
            "circulationPage"
        ),

    services:
        document.getElementById(
            "servicesPage"
        ),

    controlUnit:
        document.getElementById(
            "controlUnitPage"
        )
};


const navItems =
    document.querySelectorAll(
        ".nav-item"
    );


/* =========================================
   NAVIGATION
   ========================================= */

function openPage(
    pageName
) {

    Object.values(
        pages
    ).forEach(
        page => {

            if (page) {

                page.classList.remove(
                    "active"
                );

            }

        }
    );


    if (!pages[pageName]) {

        console.error(
            "Page not found:",
            pageName
        );

        return;

    }


    pages[pageName].classList.add(
        "active"
    );


    navItems.forEach(
        item => {

            item.classList.toggle(
                "active",
                item.dataset.page ===
                pageName
            );

        }
    );


    if (
        pageName ===
        "books"
    ) {

        renderBooks();

    }


    if (
        pageName ===
        "members"
    ) {

        renderMembers();

    }


    if (
        pageName ===
        "circulation"
    ) {

        renderCirculation();

    }


    window.scrollTo(
        0,
        0
    );

}


/* NAV CLICK */

navItems.forEach(
    item => {

        item.addEventListener(
            "click",
            () => {

                openPage(
                    item.dataset.page
                );

            }
        );

    }
);


/* =========================================
   THEME
   ========================================= */

const themeButton =
    document.getElementById(
        "themeButton"
    );


const themeMenu =
    document.getElementById(
        "themeMenu"
    );


if (
    themeButton &&
    themeMenu
) {

    themeButton.addEventListener(
        "click",
        () => {

            themeMenu.classList.toggle(
                "open"
            );

        }
    );


    themeMenu
        .querySelectorAll(
            "button"
        )
        .forEach(
            button => {

                button.addEventListener(
                    "click",
                    () => {

                        const theme =
                            button.dataset.theme;


                        if (
                            theme ===
                            "light"
                        ) {

                            document.body
                                .removeAttribute(
                                    "data-theme"
                                );

                        }

                        else {

                            document.body.dataset.theme =
                                theme;

                        }


                        localStorage.setItem(
                            "smartlib_theme",
                            theme
                        );


                        themeMenu.classList.remove(
                            "open"
                        );


                        drawLibrary();

                    }
                );

            }
        );

}


/* =========================================
   LOAD SAVED THEME
   ========================================= */

const savedTheme =
    localStorage.getItem(
        "smartlib_theme"
    );


if (
    savedTheme &&
    savedTheme !==
    "light"
) {

    document.body.dataset.theme =
        savedTheme;

}


/* =========================================
   DATE
   ========================================= */

const todayElement =
    document.getElementById(
        "today"
    );


if (todayElement) {

    todayElement.textContent =
        new Date().toLocaleDateString(
            "en-IN",
            {
                weekday:
                    "short",

                day:
                    "numeric",

                month:
                    "short",

                year:
                    "numeric"
            }
        );

}


/* =========================================
   API REQUEST
   ========================================= */

async function apiRequest(
    path
) {

    const response =
        await fetch(
            API + path,

            {
                method:
                    "GET",

                cache:
                    "no-store"
            }
        );


    if (
        !response.ok
    ) {

        throw new Error(
            "HTTP " +
            response.status
        );

    }


    return await response.json();

}


/* =========================================
   CONNECTION
   ========================================= */

async function checkServer() {

    const dot =
        document.getElementById(
            "serverDot"
        );


    const text =
        document.getElementById(
            "serverText"
        );


    const info =
        document.getElementById(
            "serverInfo"
        );


    try {

        await apiRequest(
            "/api/status"
        );


        if (dot) {

            dot.classList.add(
                "online"
            );

            dot.classList.remove(
                "offline"
            );

        }


        if (text) {

            text.textContent =
                "Backend online";

        }


        if (info) {

            info.textContent =
                "localhost:8080";

        }

    }

    catch {

        if (dot) {

            dot.classList.add(
                "offline"
            );

            dot.classList.remove(
                "online"
            );

        }


        if (text) {

            text.textContent =
                "Backend offline";

        }


        if (info) {

            info.textContent =
                "Start SmartLibServer.exe";

        }

    }

}


/* =========================================
   LOAD BOOKS
   ========================================= */

async function loadBooks()
{
    try
    {
        const data =
            await apiRequest(
                "/api/books"
            );

        books =
            Array.isArray(data)
                ? data.map(book => ({
                    id: Number(book.id),
                    title: book.title || "",
                    author: book.author || "",

                    issued:
                        typeof book.issued === "boolean"
                            ? book.issued
                            : book.status === "Issued"
                              || book.available === false
                }))
                : [];

        renderDashboard();
        renderBooks();
        renderCirculation();

        drawLibrary();
    }
    catch (error)
    {
        console.error(
            "Load Books Error:",
            error
        );

        showToast(
            "Books could not be loaded. Start the backend.",
            true
        );
    }
}


/* =========================================
   LOAD MEMBERS
   ========================================= */

async function loadMembers()
{
    try
    {
        const data =
            await apiRequest(
                "/api/members"
            );

        members =
            Array.isArray(data)
                ? data.map(member => ({
                    id: Number(member.id),
                    name: member.name || ""
                }))
                : [];

        const totalMembers =
            document.getElementById(
                "totalMembers"
            );

        if (totalMembers)
        {
            totalMembers.textContent =
                members.length;
        }

        renderMembers();
    }
    catch (error)
    {
        console.error(
            "Load Members Error:",
            error
        );

        showToast(
            "Members could not be loaded.",
            true
        );
    }
}


/* =========================================
   DASHBOARD
   ========================================= */

function renderDashboard() {

    const issued =
        books.filter(
            book =>
                book.issued
        ).length;


    const available =
        books.length -
        issued;


    const totalBooks =
        document.getElementById(
            "totalBooks"
        );


    const issuedBooks =
        document.getElementById(
            "issuedBooks"
        );


    const availableBooks =
        document.getElementById(
            "availableBooks"
        );


    if (totalBooks) {

        totalBooks.textContent =
            books.length;

    }


    if (issuedBooks) {

        issuedBooks.textContent =
            issued;

    }


    if (availableBooks) {

        availableBooks.textContent =
            available;

    }


    const container =
        document.getElementById(
            "recentBooks"
        );


    if (!container) {

        return;

    }


    if (
        books.length ===
        0
    ) {

        container.innerHTML = `
            <div class="empty">
                No books found.
            </div>
        `;

        return;

    }


    container.innerHTML =
        books
            .slice(
                0,
                5
            )
            .map(
                book => {

                    const status =
                        book.issued
                        ? "Issued"
                        : "Available";


                    const statusClass =
                        book.issued
                        ? "status-issued"
                        : "status-available";


                    return `

                        <div class="recent-row">

                            <div class="book-chip">
                                ${escapeHTML(
                                    book.title
                                        .charAt(0)
                                )}
                            </div>

                            <div class="recent-info">

                                <strong>
                                    ${escapeHTML(
                                        book.title
                                    )}
                                </strong>

                                <span>
                                    ${escapeHTML(
                                        book.author
                                    )}
                                </span>

                            </div>

                            <span
                                class="
                                    status-pill
                                    ${statusClass}
                                "
                            >
                                ${status}
                            </span>

                        </div>

                    `;

                }
            )
            .join("");

}


/* =========================================
   BOOK TABLE
   ========================================= */

function renderBooks() {

    const table =
        document.getElementById(
            "bookTable"
        );


    if (!table) {

        return;

    }


    const search =
        (
            document.getElementById(
                "bookSearch"
            )?.value ||
            ""
        )
        .toLowerCase()
        .trim();


    const filter =
        document.getElementById(
            "bookFilter"
        )?.value ||
        "all";


    const filtered =
        books.filter(
            book => {

                const searchMatch =

                    !search ||

                    String(
                        book.id
                    )
                    .includes(
                        search
                    ) ||

                    book.title
                        .toLowerCase()
                        .includes(
                            search
                        ) ||

                    book.author
                        .toLowerCase()
                        .includes(
                            search
                        );


                const filterMatch =

                    filter ===
                    "all"

                    ||

                    (
                        filter ===
                        "available"
                        &&
                        !book.issued
                    )

                    ||

                    (
                        filter ===
                        "issued"
                        &&
                        book.issued
                    );


                return (
                    searchMatch &&
                    filterMatch
                );

            }
        );


    if (
        filtered.length ===
        0
    ) {

        table.innerHTML = `
            <div class="empty">
                No books found.
            </div>
        `;

        return;

    }


    table.innerHTML = `

        <div class="table-scroll">

            <table class="data-table">

                <thead>

                    <tr>

                        <th>
                            Book
                        </th>

                        <th>
                            ID
                        </th>

                        <th>
                            Author
                        </th>

                        <th>
                            Status
                        </th>

                        <th>
                            Action
                        </th>

                    </tr>

                </thead>

                <tbody>

                    ${
                        filtered
                            .map(
                                book => {

                                    const status =
                                        book.issued
                                        ? "Issued"
                                        : "Available";


                                    const statusClass =
                                        book.issued
                                        ? "status-issued"
                                        : "status-available";


                                    return `

                                        <tr>

                                            <td
                                                class="
                                                    book-title
                                                "
                                            >

                                                <strong>
                                                    ${escapeHTML(
                                                        book.title
                                                    )}
                                                </strong>

                                                <span>
                                                    SMARTLIB collection
                                                </span>

                                            </td>


                                            <td>
                                                ${book.id}
                                            </td>


                                            <td>
                                                ${escapeHTML(
                                                    book.author
                                                )}
                                            </td>


                                            <td>

                                                <span
                                                    class="
                                                        status-pill
                                                        ${statusClass}
                                                    "
                                                >
                                                    ${status}
                                                </span>

                                            </td>


                                            <td>

                                                <button
                                                    class="
                                                        action-button
                                                    "
                                                    onclick="
                                                        ${
                                                            book.issued

                                                            ? `returnBook(${book.id})`

                                                            : `issueBook(${book.id})`
                                                        }
                                                    "
                                                >

                                                    ${
                                                        book.issued

                                                        ? "Return"

                                                        : "Issue"
                                                    }

                                                </button>

                                            </td>

                                        </tr>

                                    `;

                                }
                            )
                            .join("")
                    }

                </tbody>

            </table>

        </div>

    `;

}


/* =========================================
   ISSUE BOOK
   ========================================= */

async function issueBook(
    id
) {

    try {

        const result =
            await apiRequest(
                "/api/issue?id=" +
                id
            );


        if (
            result.success
        ) {

            showToast(
                "Book issued successfully."
            );


            await loadBooks();

            renderCirculation();

        }

        else {

            showToast(
                "Book could not be issued.",
                true
            );

        }

    }

    catch {

        showToast(
            "Issue request failed.",
            true
        );

    }

}


/* =========================================
   RETURN BOOK
   ========================================= */

async function returnBook(
    id
) {

    try {

        const result =
            await apiRequest(
                "/api/return?id=" +
                id
            );


        if (
            result.success
        ) {

            showToast(
                "Book returned successfully."
            );


            await loadBooks();

            renderCirculation();

        }

        else {

            showToast(
                "Book could not be returned.",
                true
            );

        }

    }

    catch {

        showToast(
            "Return request failed.",
            true
        );

    }

}


/* =========================================
   CIRCULATION PAGE
   ========================================= */

function renderCirculation() {

    const issueSelect =
        document.getElementById(
            "issueSelect"
        );


    const returnSelect =
        document.getElementById(
            "returnSelect"
        );


    if (
        !issueSelect ||
        !returnSelect
    ) {

        return;

    }


    const available =
        books.filter(
            book =>
                !book.issued
        );


    const issued =
        books.filter(
            book =>
                book.issued
        );


    issueSelect.innerHTML =
        available.length

        ? `

            <option value="">
                Select an available book
            </option>

            ${
                available
                    .map(
                        book => `

                            <option
                                value="${book.id}"
                            >
                                ${escapeHTML(
                                    book.title
                                )}
                                -
                                ${book.id}
                            </option>

                        `
                    )
                    .join("")
            }

        `

        : `

            <option value="">
                No available books
            </option>

        `;


    returnSelect.innerHTML =
        issued.length

        ? `

            <option value="">
                Select an issued book
            </option>

            ${
                issued
                    .map(
                        book => `

                            <option
                                value="${book.id}"
                            >
                                ${escapeHTML(
                                    book.title
                                )}
                                -
                                ${book.id}
                            </option>

                        `
                    )
                    .join("")
            }

        `

        : `

            <option value="">
                No issued books
            </option>

        `;


    renderCirculationTable();

}


/* =========================================
   CIRCULATION TABLE
   ========================================= */

function renderCirculationTable() {

    const container =
        document.getElementById(
            "circulationTable"
        );


    if (!container) {

        return;

    }


    if (
        books.length ===
        0
    ) {

        container.innerHTML = `
            <div class="empty">
                No circulation records.
            </div>
        `;

        return;

    }


    container.innerHTML = `

        <div class="table-scroll">

            <table class="data-table">

                <thead>

                    <tr>

                        <th>
                            Book
                        </th>

                        <th>
                            ID
                        </th>

                        <th>
                            Status
                        </th>

                        <th>
                            Action
                        </th>

                    </tr>

                </thead>

                <tbody>

                    ${
                        books
                            .map(
                                book => {

                                    const status =
                                        book.issued
                                        ? "Issued"
                                        : "Available";


                                    const statusClass =
                                        book.issued
                                        ? "status-issued"
                                        : "status-available";


                                    return `

                                        <tr>

                                            <td
                                                class="
                                                    book-title
                                                "
                                            >

                                                <strong>
                                                    ${escapeHTML(
                                                        book.title
                                                    )}
                                                </strong>

                                                <span>
                                                    ${escapeHTML(
                                                        book.author
                                                    )}
                                                </span>

                                            </td>


                                            <td>
                                                ${book.id}
                                            </td>


                                            <td>

                                                <span
                                                    class="
                                                        status-pill
                                                        ${statusClass}
                                                    "
                                                >
                                                    ${status}
                                                </span>

                                            </td>


                                            <td>

                                                <button
                                                    class="
                                                        action-button
                                                    "
                                                    onclick="
                                                        ${
                                                            book.issued

                                                            ? `returnBook(${book.id})`

                                                            : `issueBook(${book.id})`
                                                        }
                                                    "
                                                >

                                                    ${
                                                        book.issued

                                                        ? "Return"

                                                        : "Issue"
                                                    }

                                                </button>

                                            </td>

                                        </tr>

                                    `;

                                }
                            )
                            .join("")
                    }

                </tbody>

            </table>

        </div>

    `;

}


/* =========================================
   ISSUE SELECT
   ========================================= */

async function issueSelected() {

    const select =
        document.getElementById(
            "issueSelect"
        );


    const message =
        document.getElementById(
            "issueMessage"
        );


    if (
        !select ||
        !message
    ) {

        return;

    }


    const id =
        select.value;


    if (!id) {

        message.textContent =
            "Please select a book.";

        message.style.color =
            "var(--danger)";

        return;

    }


    await issueBook(
        Number(id)
    );


    message.textContent =
        "Book issued.";

    message.style.color =
        "var(--success)";


    renderCirculation();

}


/* =========================================
   RETURN SELECT
   ========================================= */

async function returnSelected() {

    const select =
        document.getElementById(
            "returnSelect"
        );


    const message =
        document.getElementById(
            "returnMessage"
        );


    if (
        !select ||
        !message
    ) {

        return;

    }


    const id =
        select.value;


    if (!id) {

        message.textContent =
            "Please select a book.";

        message.style.color =
            "var(--danger)";

        return;

    }


    await returnBook(
        Number(id)
    );


    message.textContent =
        "Book returned.";

    message.style.color =
        "var(--success)";


    renderCirculation();

}


/* =========================================
   MEMBERS
   ========================================= */

function renderMembers() {

    const grid =
        document.getElementById(
            "memberGrid"
        );


    if (!grid) {

        return;

    }


    if (
        members.length ===
        0
    ) {

        grid.innerHTML = `
            <div class="panel empty">
                No members found.
            </div>
        `;

        return;

    }


    grid.innerHTML =
        members
            .map(
                member => {

                    const initial =
                        String(
                            member.name
                        )
                        .charAt(0)
                        .toUpperCase();


                    return `

                        <div
                            class="
                                panel
                                member-card
                            "
                        >

                            <div
                                class="
                                    member-avatar
                                "
                            >
                                ${initial}
                            </div>


                            <div
                                class="
                                    member-info
                                "
                            >

                                <strong>
                                    ${escapeHTML(
                                        member.name
                                    )}
                                </strong>

                                <span>
                                    Member ID:
                                    ${member.id}
                                </span>

                            </div>

                        </div>

                    `;

                }
            )
            .join("");

}


/* =========================================
   ADD BOOK / ADD MEMBER
   ========================================= */

function openBookModal()
{
    const modal =
        document.getElementById(
            "bookModal"
        );

    if (modal)
    {
        modal.classList.add(
            "show"
        );
    }
}


function closeBookModal()
{
    const modal =
        document.getElementById(
            "bookModal"
        );

    if (modal)
    {
        modal.classList.remove(
            "show"
        );
    }
}


function openMemberModal()
{
    const modal =
        document.getElementById(
            "memberModal"
        );

    if (modal)
    {
        modal.classList.add(
            "show"
        );
    }
}


function closeMemberModal()
{
    const modal =
        document.getElementById(
            "memberModal"
        );

    if (modal)
    {
        modal.classList.remove(
            "show"
        );
    }
}


/* =========================================
   ADD BOOK
   ========================================= */

async function addBook()
{
    const id =
        Number(
            document.getElementById(
                "newBookId"
            )?.value
        );

    const title =
        document
            .getElementById(
                "newBookTitle"
            )
            ?.value
            .trim() || "";

    const author =
        document
            .getElementById(
                "newBookAuthor"
            )
            ?.value
            .trim() || "";


    if (
        !id ||
        !title ||
        !author
    )
    {
        showToast(
            "Please fill all book fields.",
            true
        );

        return;
    }


    try
    {
        const result =
            await apiRequest(
                "/api/addbook?id=" +
                encodeURIComponent(id) +
                "&title=" +
                encodeURIComponent(title) +
                "&author=" +
                encodeURIComponent(author)
            );


        if (!result.success)
        {
            showToast(
                result.message ||
                "Book ID already exists.",
                true
            );

            return;
        }


        const idElement =
            document.getElementById(
                "newBookId"
            );

        const titleElement =
            document.getElementById(
                "newBookTitle"
            );

        const authorElement =
            document.getElementById(
                "newBookAuthor"
            );


        if (idElement)
            idElement.value = "";

        if (titleElement)
            titleElement.value = "";

        if (authorElement)
            authorElement.value = "";


        closeBookModal();


        await loadBooks();


        showToast(
            "Book added successfully."
        );
    }
    catch (error)
    {
        console.error(
            "Add Book Error:",
            error
        );

        showToast(
            "Add Book failed. Check backend.",
            true
        );
    }
}


/* =========================================
   ADD MEMBER
   ========================================= */

async function addMember()
{
    const id =
        Number(
            document.getElementById(
                "newMemberId"
            )?.value
        );

    const name =
        document
            .getElementById(
                "newMemberName"
            )
            ?.value
            .trim() || "";


    if (
        !id ||
        !name
    )
    {
        showToast(
            "Please fill all member fields.",
            true
        );

        return;
    }


    try
    {
        const result =
            await apiRequest(
                "/api/addmember?id=" +
                encodeURIComponent(id) +
                "&name=" +
                encodeURIComponent(name)
            );


        if (!result.success)
        {
            showToast(
                result.message ||
                "Member ID already exists.",
                true
            );

            return;
        }


        const idElement =
            document.getElementById(
                "newMemberId"
            );

        const nameElement =
            document.getElementById(
                "newMemberName"
            );


        if (idElement)
            idElement.value = "";

        if (nameElement)
            nameElement.value = "";


        closeMemberModal();


        await loadMembers();


        showToast(
            "Member added successfully."
        );
    }
    catch (error)
    {
        console.error(
            "Add Member Error:",
            error
        );

        showToast(
            "Add Member failed. Check backend.",
            true
        );
    }
}


/* =========================================
   HTML BUTTON SUPPORT
   ========================================= */

window.openBookModal =
    openBookModal;

window.closeBookModal =
    closeBookModal;

window.addBook =
    addBook;

window.openMemberModal =
    openMemberModal;

window.closeMemberModal =
    closeMemberModal;

window.addMember =
    addMember;


/* =========================================
   LIBRARY SERVICE
   ========================================= */

async function calculateService() {

    const daysElement =
        document.getElementById(
            "serviceDays"
        );


    const rateElement =
        document.getElementById(
            "serviceRate"
        );


    if (
        !daysElement ||
        !rateElement
    ) {

        return;

    }


    const days =
        Number(
            daysElement.value
        );


    const rate =
        Number(
            rateElement.value
        );


    if (
        !Number.isFinite(days) ||
        !Number.isFinite(rate) ||
        days < 0 ||
        rate < 0
    ) {

        showToast(
            "Enter valid numbers.",
            true
        );

        return;

    }


    try {

        const result =
            await apiRequest(
                "/api/coa?a=" +
                days +
                "&b=" +
                rate
            );


        const amount =
            Number(
                result.multiply
            );


        const amountElement =
            document.getElementById(
                "serviceAmount"
            );


        const textElement =
            document.getElementById(
                "serviceText"
            );


        if (amountElement) {

            amountElement.textContent =
                "₹" +
                amount.toLocaleString(
                    "en-IN"
                );

        }


        if (textElement) {

            textElement.textContent =
                `${days} days × ₹${rate} per day`;

        }


        showToast(
            "Amount calculated."
        );

    }

    catch {

        showToast(
            "Could not calculate amount.",
            true
        );

    }

}


/* =========================================
   CONTROL UNIT
   ========================================= */

async function runControlUnit() {

    const opcodeElement =
        document.getElementById(
            "controlOpcode"
        );


    if (!opcodeElement) {

        return;

    }


    const opcode =
        Number(
            opcodeElement.value
        );


    const instructionNames = {

        1:
            "ADD",

        2:
            "SUB",

        3:
            "MUL",

        4:
            "CMP"

    };


    const instruction =
        instructionNames[
            opcode
        ] ||
        "UNKNOWN";


    const instructionElement =
        document.getElementById(
            "cuInstruction"
        );


    const resultElement =
        document.getElementById(
            "cuResultText"
        );


    if (instructionElement) {

        instructionElement.textContent =
            instruction;

    }


    if (resultElement) {

        resultElement.textContent =
            "Decoding " +
            instruction +
            "...";

    }


    resetControlSteps();


    /*
       CPU CYCLE ANIMATION
    */

    activateControlStep(
        "cuFetch",
        0
    );

    activateControlStep(
        "cuDecode",
        500
    );

    activateControlStep(
        "cuExecute",
        1000
    );

    activateControlStep(
        "cuWrite",
        1500
    );


    try {

        const result =
            await apiRequest(
                "/api/control?opcode=" +
                opcode
            );


        /*
           CONTROL SIGNALS
        */

        setSignal(
            "regRead",
            result.registerRead
        );


        setSignal(
            "aluEnable",
            result.aluEnable
        );


        setSignal(
            "regWrite",
            result.registerWrite
        );


        setSignal(
            "flagWrite",
            result.flagWrite
        );


        /*
           CONTROL WORD
        */

        const controlWordElement =
            document.getElementById(
                "cuControlWord"
            );


        if (controlWordElement) {

            controlWordElement.textContent =
                result.controlWord ||
                getControlWord(
                    result
                );

        }


        /*
           SUCCESS MESSAGE
        */

        if (resultElement) {

            resultElement.textContent =
                instruction +
                " instruction decoded successfully";

        }


        showToast(
            instruction +
            " decoded successfully."
        );

    }

    catch (error) {

        console.error(
            "Control Unit error:",
            error
        );


        if (resultElement) {

            resultElement.textContent =
                "Control Unit API not available";

        }


        showToast(
            "Control Unit backend API is not available.",
            true
        );

    }

}


/* =========================================
   CONTROL SIGNAL
   ========================================= */

function setSignal(
    id,
    enabled
) {

    const element =
        document.getElementById(
            id
        );


    if (!element) {

        return;

    }


    element.textContent =
        enabled
        ? "ON"
        : "OFF";


    element.classList.toggle(
        "on",
        Boolean(enabled)
    );


    element.classList.toggle(
        "off",
        !enabled
    );

}


/* =========================================
   CONTROL CYCLE RESET
   ========================================= */

function resetControlSteps() {

    document
        .querySelectorAll(
            ".cu-step"
        )
        .forEach(
            step => {

                step.classList.remove(
                    "active"
                );

            }
        );

}


/* =========================================
   CONTROL CYCLE ANIMATION
   ========================================= */

function activateControlStep(
    id,
    delay
) {

    setTimeout(
        () => {

            const element =
                document.getElementById(
                    id
                );


            if (element) {

                element.classList.add(
                    "active"
                );

            }

        },
        delay
    );

}


/* =========================================
   CONTROL WORD
   ========================================= */

function getControlWord(
    result
) {

    const r =
        result.registerRead
        ? 1
        : 0;


    const a =
        result.aluEnable
        ? 1
        : 0;


    const w =
        result.registerWrite
        ? 1
        : 0;


    const f =
        result.flagWrite
        ? 1
        : 0;


    return (
        "0000 " +
        f +
        w +
        a +
        r
    );

}


/* =========================================
   SEARCH
   ========================================= */

const bookSearch =
    document.getElementById(
        "bookSearch"
    );


if (bookSearch) {

    bookSearch.addEventListener(
        "input",
        renderBooks
    );

}


const bookFilter =
    document.getElementById(
        "bookFilter"
    );


if (bookFilter) {

    bookFilter.addEventListener(
        "change",
        renderBooks
    );

}


const globalSearch =
    document.getElementById(
        "globalSearch"
    );


if (globalSearch) {

    globalSearch.addEventListener(
        "input",
        event => {

            const text =
                event.target.value.trim();


            if (!text) {

                return;

            }


            openPage(
                "books"
            );


            const searchElement =
                document.getElementById(
                    "bookSearch"
                );


            if (searchElement) {

                searchElement.value =
                    text;

            }


            renderBooks();

        }
    );

}


/* =========================================
   TOAST
   ========================================= */

function showToast(
    message,
    error = false
) {

    const toast =
        document.getElementById(
            "toast"
        );


    if (!toast) {

        return;

    }


    toast.textContent =
        message;


    toast.classList.toggle(
        "error",
        error
    );


    toast.classList.add(
        "show"
    );


    clearTimeout(
        window.toastTimer
    );


    window.toastTimer =
        setTimeout(
            () => {

                toast.classList.remove(
                    "show"
                );

            },

            2500
        );

}


/* =========================================
   HTML SAFETY
   ========================================= */

function escapeHTML(
    value
) {

    return String(
        value
    )

    .replaceAll(
        "&",
        "&amp;"
    )

    .replaceAll(
        "<",
        "&lt;"
    )

    .replaceAll(
        ">",
        "&gt;"
    )

    .replaceAll(
        '"',
        "&quot;"
    )

    .replaceAll(
        "'",
        "&#039;"
    );

}


/* =========================================
   LIBRARY GRAPHICS
   ========================================= */

const canvas =
    document.getElementById(
        "libraryCanvas"
    );


const ctx =
    canvas
    ? canvas.getContext(
        "2d"
    )
    : null;


/* =========================================
   BOOK SETTINGS
   ========================================= */

let selectedBook =
    0;


const names = [

    "Atomic Habit",

    "Life is Pie",

    "Hardwork",

    "Health is Wealth",

    "Seasons",

    "Not give untill Won"

];


/* Book X positions */

let bookX = [

    85,

    140,

    195,

    250,

    305,

    360

];


/* Book Y positions */

let bookY = [

    121,

    104,

    87,

    121,

    104,

    87

];


/* Book heights */

let bookHeight = [

    125,

    142,

    159,

    125,

    142,

    159

];


/* =========================================
   DRAW LIBRARY
   ========================================= */

function drawLibrary() {

    if (
        !canvas ||
        !ctx
    ) {

        return;

    }


    const width =
        canvas.width;


    const height =
        canvas.height;


    ctx.clearRect(
        0,
        0,
        width,
        height
    );


    const primary =
        getComputedStyle(
            document.body
        )
        .getPropertyValue(
            "--primary"
        )
        .trim();


    const text =
        getComputedStyle(
            document.body
        )
        .getPropertyValue(
            "--text"
        )
        .trim();


    /* =====================================
       SHELF
       ===================================== */

    ctx.globalAlpha =
        0.16;


    ctx.fillStyle =
        primary;


    ctx.fillRect(
        65,
        250,
        370,
        13
    );


    ctx.globalAlpha =
        1;


    /* =====================================
       BOOK COLORS
       ===================================== */

    const colors = [

        primary,

        "#7c3aed",

        "#15803d",

        "#ea580c",

        "#64748b",

        "#2563eb"

    ];


    /* =====================================
       DRAW BOOKS
       ===================================== */

    for (
        let i = 0;
        i < 6;
        i++
    ) {

        const x =
            bookX[i];


        const y =
            bookY[i];


        const currentHeight =
            bookHeight[i];


        /* Selected book */

        if (
            i ===
            selectedBook
        ) {

            ctx.fillStyle =
                "#facc15";

        }

        else {

            ctx.fillStyle =
                colors[i];

        }


        /* Book body */

        ctx.beginPath();


        ctx.roundRect(
            x,
            y,
            40,
            currentHeight,
            5
        );


        ctx.fill();


        /* =================================
           BOOK BORDER
           ================================= */

        ctx.strokeStyle =
            i ===
            selectedBook
            ? "#ffffff"
            : "transparent";


        ctx.lineWidth =
            3;


        ctx.stroke();


        /* =================================
           BOOK NAME
           ================================= */

        ctx.save();


        ctx.fillStyle =
            "white";


        ctx.font =
            "bold 9px Arial";


        ctx.translate(
            x + 22,
            y + currentHeight - 12
        );


        ctx.rotate(
            -Math.PI / 2
        );


        ctx.fillText(
            names[i],
            0,
            0
        );


        ctx.restore();

    }


    /* =====================================
       SHELF BASE
       ===================================== */

    ctx.fillStyle =
        text;


    ctx.globalAlpha =
        0.18;


    ctx.fillRect(
        55,
        265,
        390,
        7
    );


    ctx.globalAlpha =
        1;


    /* =====================================
       CONTROL INFORMATION
       ===================================== */

    ctx.fillStyle =
        text;


    ctx.font =
        "12px Arial";


    ctx.fillText(
        "1-6 Select Book",
        55,
        295
    );


    ctx.fillText(
        "A / D = Move",
        55,
        315
    );


    ctx.fillText(
        "W / S = Move Shelf",
        180,
        315
    );


    ctx.fillText(
        "+ / - = Zoom",
        320,
        315
    );

}


/* =========================================
   KEYBOARD CONTROL
   ========================================= */

document.addEventListener(
    "keydown",
    function(event) {

        const key =
            event.key;


        /* =================================
           SELECT BOOK
           ================================= */

        if (
            key >= "1" &&
            key <= "6"
        ) {

            selectedBook =
                Number(
                    key
                ) -
                1;


            drawLibrary();

            return;

        }


        /* =================================
           MOVE LEFT
           ================================= */

        if (
            key === "a" ||
            key === "A"
        ) {

            bookX[
                selectedBook
            ] -= 5;


            if (
                bookX[
                    selectedBook
                ] < 65
            ) {

                bookX[
                    selectedBook
                ] = 65;

            }


            drawLibrary();

            return;

        }


        /* =================================
           MOVE RIGHT
           ================================= */

        if (
            key === "d" ||
            key === "D"
        ) {

            bookX[
                selectedBook
            ] += 5;


            if (
                bookX[
                    selectedBook
                ] > 475
            ) {

                bookX[
                    selectedBook
                ] = 475;

            }


            drawLibrary();

            return;

        }


        /* =================================
           MOVE UP
           ================================= */

        if (
            key === "w" ||
            key === "W"
        ) {

            bookY[
                selectedBook
            ] -= 5;


            drawLibrary();

            return;

        }


        /* =================================
           MOVE DOWN
           ================================= */

        if (
            key === "s" ||
            key === "S"
        ) {

            bookY[
                selectedBook
            ] += 5;


            drawLibrary();

            return;

        }


        /* =================================
           ZOOM IN
           ================================= */

        if (
            key === "+"
        ) {

            bookHeight[
                selectedBook
            ] += 5;


            drawLibrary();

            return;

        }


        /* =================================
           ZOOM OUT
           ================================= */

        if (
            key === "-" &&
            bookHeight[
                selectedBook
            ] > 60
        ) {

            bookHeight[
                selectedBook
            ] -= 5;


            drawLibrary();

            return;

        }

    }
);


/* =========================================
   FIRST DRAW
   ========================================= */

drawLibrary();


/* =========================================
   START APPLICATION
   ========================================= */

async function startApplication() {

    drawLibrary();

    await checkServer();

    await loadBooks();

    await loadMembers();

}


startApplication();


/* =========================================
   KEEP CHECKING BACKEND
   ========================================= */

setInterval(
    checkServer,
    5000
);