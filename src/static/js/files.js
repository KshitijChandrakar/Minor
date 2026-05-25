// ─── File Store ──────────────────────────────────────────────────────────────
// Central source of truth for all open files.
// { filename: string → content: string }

export let fileStore = {
    "main.typ": "Hello, Try typing in the textbox to the right to render.",
};
export let activeFile = "main.typ";
export let mainFile = "main.typ";

export let filesChanged = {
    mainFile: true,
};
export function setActiveFile(name) {
    filesChanged[name] = true;
    activeFile = name;
    console.log("Changed Active File to", name);
}

export function setMainFile(name) {
    mainFile = name;
    renderSidebar();
    console.log("Changed Main File to", name);
}

// Add or overwrite a file
export function putFile(name, content) {
    fileStore[name] = content;
    renderSidebar();
    syncFileToServer(name, content);
}

function syncFileToServer(name, content) {
    const projectId = window.projectId; // replace with however you get the project ID

    fetch("/api/filesChange", {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            [projectId]: [
                {
                    filename: name,
                    newContent: content,
                },
            ],
        }),
    })
        .then(function (response) {
            return response.json();
        })
        .then(function (data) {
            if (data.status !== "OK") {
                console.error("File sync failed:", data.error);
            }
        })
        .catch(function (err) {
            console.error("File sync error:", err);
        });
}

// Rename a file (preserves content, updates activeFile / mainFile if needed)
export function renameFile(oldName, newName) {
    if (!newName || newName === oldName || fileStore[newName] !== undefined)
        return;
    fileStore[newName] = fileStore[oldName];
    delete fileStore[oldName];
    if (activeFile === oldName) activeFile = newName;
    if (mainFile === oldName) mainFile = newName;
    renderSidebar();
}

// Delete a file (guards against deleting the last file)
export function deleteFile(name) {
    const keys = Object.keys(fileStore);
    if (keys.length <= 1) return; // always keep at least one file
    delete fileStore[name];
    if (activeFile === name) activeFile = Object.keys(fileStore)[0];
    if (mainFile === name) mainFile = Object.keys(fileStore)[0];
    renderSidebar();
}

// ─── Files Context Bar ───────────────────────────────────────────────────────────
function showContextMenu(e, name) {
    e.preventDefault();

    // Remove existing context menu if any
    const existingMenu = document.querySelector(".custom-context-menu");
    if (existingMenu) {
        existingMenu.remove();
    }

    // Create context menu
    const menu = document.createElement("div");
    menu.className = "custom-context-menu";
    menu.style.position = "fixed";
    menu.style.left = `${e.clientX}px`;
    menu.style.top = `${e.clientY}px`;
    menu.style.backgroundColor = "white";
    menu.style.border = "1px solid #ddd";
    menu.style.borderRadius = "4px";
    menu.style.boxShadow = "0 2px 10px rgba(0,0,0,0.1)";
    menu.style.zIndex = "1000";
    menu.style.minWidth = "150px";

    // Menu options
    const options = [
        {
            label: "Rename",
            action: () => {
                const newname = prompt("rename to:", name);
                if (!newname) return;
                const safename = newname.includes(".")
                    ? newname
                    : newname + ".typ";
                renameFile(name, safename);
                if (window.onActiveFileChange)
                    window.onActiveFileChange(activeFile);
            },
        },
        {
            label: "Delete",
            action: () => {
                if (!confirm(`delete "${name}"?`)) return;
                deleteFile(name);
                if (window.onActiveFileChange)
                    window.onActiveFileChange(activeFile);
            },
        },
        {
            label: "Mark as Main",
            action: () => {
                if (name !== mainFile) {
                    setMainFile(name);
                    if (window.onMainFileChange) window.onMainFileChange(name);
                }
            },
        },
    ];

    options.forEach((option) => {
        const menuItem = document.createElement("div");
        menuItem.textContent = option.label;
        menuItem.style.padding = "8px 12px";
        menuItem.style.cursor = "pointer";
        menuItem.style.fontSize = "14px";

        menuItem.addEventListener("mouseenter", () => {
            menuItem.style.backgroundColor = "#f5f5f5";
        });

        menuItem.addEventListener("mouseleave", () => {
            menuItem.style.backgroundColor = "white";
        });

        menuItem.addEventListener("click", () => {
            option.action();
            menu.remove();
        });

        menu.appendChild(menuItem);
    });

    document.body.appendChild(menu);

    // Close menu when clicking elsewhere
    const closeMenu = (e) => {
        if (!menu.contains(e.target)) {
            menu.remove();
            document.removeEventListener("click", closeMenu);
            document.removeEventListener("contextmenu", closeMenu);
        }
    };

    setTimeout(() => {
        document.addEventListener("click", closeMenu);
        document.addEventListener("contextmenu", closeMenu);
    }, 0);
}

// ─── File Info Bar ───────────────────────────────────────────────────────────
// Updates #file-info with the current editing / main file context.

export function renderFileInfo() {
    const bar = document.getElementById("file-info");
    if (!bar) {
        console.log("the Bar is in Hell");
        return;
    }
    // console.log("Active File is ", activeFile);

    // Show only the current file being edited
    bar.innerHTML = `<strong>${activeFile}</strong>`;
}

//───────────────────────────────────────────────────────────

// ─── Sidebar UI ──────────────────────────────────────────────────────────────
// Expects a <div id="sidebar">
// Calls window.onActiveFileChange(name) whenever the editor should switch files.
export function renderSidebar() {
    const sidebar = document.getElementById("files-sidebar");
    if (!sidebar) return;

    // Clear existing content except the static HTML structure
    const header = sidebar.querySelector(".sidebar-header");
    const list = sidebar.querySelector(".sidebar-list");
    const newBtn = header.querySelector(".sidebar-new-btn");

    const newBtnClone = newBtn.cloneNode(true);
    newBtn.parentNode.replaceChild(newBtnClone, newBtn);
    newBtnClone.addEventListener("click", () => {
        const name = prompt("New file name:");
        if (!name) return;
        console.log(`Pressed Button ${name}`);
        const safeName = name.includes(".") ? name : name + ".typ";
        putFile(safeName, "");
        switchToFile(safeName);
    });

    // Clear and rebuild file list
    list.innerHTML = "";

    Object.keys(fileStore).forEach((name) => {
        const li = document.createElement("li");
        li.className =
            "sidebar-item" +
            (name === activeFile ? " sidebar-item--active" : "") +
            (name === mainFile ? " sidebar-item--main" : "");

        // File name (click to open)
        const nameSpan = document.createElement("span");
        nameSpan.className = "sidebar-item-name inactive-file h-100 w-100";
        nameSpan.textContent = name + (name === mainFile ? " ★" : "");
        nameSpan.title = "Click to open";
        nameSpan.addEventListener("click", () => switchToFile(name));
        li.addEventListener("click", () => switchToFile(name));
        nameSpan.fileName = name;

        nameSpan.addEventListener("contextmenu", (e) => {
            console.log("context menu");
            showContextMenu(e, name);
        });
        li.appendChild(nameSpan);
        list.appendChild(li);
    });

    renderFileInfo();
}
export function switchToFile(name) {
    // Save current textarea → fileStore before switching
    if (window.editorAPI.getValue)
        window
            .toJSON(window.editorAPI.getValue())
            .then((result) => (fileStore[activeFile] = result));

    const sidebar = document.getElementById("files-sidebar");
    const list = sidebar.querySelector(".sidebar-list");
    list.querySelectorAll(".active-file").forEach((element) => {
        element.classList.remove("active-file");
        element.classList.add("inactive-file");
    });
    const newActiveFile = Array.from(list.querySelectorAll(".file")).filter(
        (element) => element.fileName === name,
    );
    newActiveFile.forEach((el) => {
        element.classList.add("active-file");
        element.classList.remove("inactive-file");
    });
    activeFile = name;
    renderSidebar(); // renderSidebar calls renderFileInfo internally
    renderFileInfo();

    if (window.onActiveFileChange) window.onActiveFileChange(name);
}

// ─── Fetch initial files from server ────────────────────────
export function fetchInitialFiles() {
    return fetch("/api/filesFetch/" + window.projectId)
        .then((response) => {
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return response.json();
        })
        .then((data) => {
            console.log("Successfully Fetched data", data);
            for (const key of Object.keys(fileStore)) {
                delete fileStore[key];
            }
            fileStore = data.files.files;

            mainFile = data.files.main_file;

            filesChanged[mainFile] = true;

            // Re-render UI
            // renderSidebar();
            // renderFileInfo();

            // Notify other modules if callbacks exist
            // if (window.onActiveFileChange)
            //     window.onActiveFileChange(activeFile);
            // if (window.onMainFileChange) window.onMainFileChange(mainFile);

            // Return the updated fileStore and mainFile for chaining
            return { fileStore, mainFile };
        })
        .catch((error) => {
            console.error("Failed to fetch initial files:", error);
            // Keep default files – no action needed
            // Re-throw or return a rejected promise to stop further .then chains
            throw error;
        });
}

window.fileStore = fileStore;
