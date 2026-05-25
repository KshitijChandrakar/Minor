import {
    fileStore,
    activeFile,
    mainFile,
    putFile,
    renderSidebar,
    switchToFile,
} from "./files.js";
// import { currentState } from "./buttons.js";
import { RenderError } from "./errors.js";
import { debounce } from "./HelperFunctions.js";

// ─── DOM refs ────────────────────────────────────────────────────────────────
const contentDiv = document.getElementById("content");
let LivePreview = document.getElementById("checkboxLivePreview");
let compileButton = document.getElementById("compile");

// ─── Typst loading ───────────────────────────────────────────────────────────
// let typstLoaded = false;
// let typstLoadingPromise = null;
//
// window.loadTypst = async function () {
//     if (typstLoaded && typeof $typst !== "undefined") return;
//     if (typstLoadingPromise) return typstLoadingPromise;
//
//     typstLoadingPromise = new Promise((resolve, reject) => {
//         const typstScript = document.createElement("script");
//         typstScript.type = "module";
//         typstScript.src = "/static/js/typst.js";
//         typstScript.id = "typst";
//         typstScript.onload = () => {
//             const checkTypst = () => {
//                 if (typeof $typst !== "undefined") {
//                     typstLoaded = true;
//                     resolve();
//                 } else {
//                     setTimeout(checkTypst, 100);
//                 }
//             };
//             checkTypst();
//         };
//         typstScript.onerror = () => reject(new Error("Failed to load Typst"));
//         document.head.appendChild(typstScript);
//     });
//
//     return typstLoadingPromise;
// };
//
// loadTypst()
//     .then(() => {
//         console.log("Loaded Typst");
//         previewSvg(fileStore[mainFile] ?? "");
//     })
//     .catch((err) => {
//         console.error("Failed to load Typst:", err);
//     });
//
// ─── Preview ─────────────────────────────────────────────────────────────────
let lastContent = null;

export function syncFilesToTypst() {
    for (const [name, content] of Object.entries(fileStore)) {
        const path = `/${name}`;

        if (name.endsWith(".typ")) {
            $typst.addSource(path, content ?? "");
        } else {
            let bytes;
            if (content?.startsWith("data:") && content.includes(";base64,")) {
                const base64 = content.split(";base64,")[1];
                const binary = atob(base64);
                bytes = new Uint8Array(binary.length);
                for (let i = 0; i < binary.length; i++) {
                    bytes[i] = binary.charCodeAt(i);
                }
            } else {
                bytes = new TextEncoder().encode(content ?? "");
            }
            $typst.mapShadow(path, bytes);
        }
    }
}

export let firstRendered = false;

export const previewSvg = (mainContent) => {
    if (mainContent === lastContent || !mainContent.trim()) return;
    lastContent = mainContent;
    console.log("Loading render with", mainContent);
    syncFilesToTypst();
    console.time("Typst Render");

    $typst
        .svg({ mainContent })
        .then((svg) => {
            hideLoadingScreen();
            console.timeEnd("Typst Render");
            console.log(`Rendered svg element { len: ${svg.length} }`);
            contentDiv.innerHTML = svg;
            const svgElem = contentDiv.firstElementChild;
            svgElem.style.border = "2px solid black";
        })
        .catch((err) => {
            hideLoadingScreen();
            console.timeEnd("Typst Render");
            console.error("Compilation Error:", err);
            RenderError(err);
        });
    console.log("Done?");
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function buildFilesPayload(entryName) {
    const files = {};
    for (const [name, content] of Object.entries(fileStore)) {
        if (name !== entryName) files[name] = content;
    }
    return files;
}

// ─── Compilation core (used by both auto‑preview and manual compile) ─────────
async function performCompilation(value) {
    const currentFormat = window.currentState || "Typst";

    if (currentFormat === "Typst") {
        const mainContent =
            activeFile === mainFile ? value : fileStore[mainFile];
        previewSvg(mainContent ?? "");
        return;
    }

    // Pandoc path – `formatMap` should be defined elsewhere (e.g., buttons.js)
    const fromFormat = formatMap[currentFormat];
    if (!fromFormat || !window.pandocModule) return;

    const entryContent = fileStore[mainFile] ?? "";
    const filesPayload = buildFilesPayload(mainFile);

    try {
        const compile_result = await window.pandocModule.convert(
            {
                from: fromFormat,
                to: "typst",
                "output-file": "output.txt",
                "resource-path": ["."],
            },
            entryContent,
            filesPayload,
        );

        if (compile_result.files?.["output.txt"]) {
            previewSvg(await compile_result.files["output.txt"].text());
        }
    } catch (error) {
        console.error("Conversion failed:", error);
    }
}

// ─── Debounced input handler – respects live preview checkbox ────────────────
const debouncedHandler = debounce(async (value) => {
    fileStore[activeFile] = value;

    // Only auto‑compile if live preview is enabled
    if (!LivePreview.checked) return;

    await performCompilation(value);
}, 1000);

window.debouncedHandler = debouncedHandler;

// ─── Live preview checkbox & compile button ──────────────────────────────────
LivePreview.addEventListener("change", (e) => {
    compileButton.classList.toggle("dn", e.target.checked);
    compileButton.classList.toggle("hidden", e.target.checked);
});

compileButton.addEventListener("click", () => {
    let currentValue;
    window.toJSON(window.editorAPI.getValue()).then((result) => {
        currentValue = result;
    });
    fileStore[activeFile] = currentValue;
    performCompilation(currentValue);
});

// ─── File switching wiring ────────────────────────────────────────────────────
window.onActiveFileChange = (name) => {
    window
        .toCurrent(fileStore[name] ?? "")
        .then((result) => window.editorAPI.loadValue(result));
    window
        .toJSON(window.editorAPI.getValue())
        .then((result) => debouncedHandler(result));
};

window.onMainFileChange = () => {
    window
        .toJSON(window.editorAPI.getValue())
        .then((result) => debouncedHandler(result));
};

// ─── Init ─────────────────────────────────────────────────────────────────────
function waitForEditorAPI() {
    return new Promise((resolve) => {
        const check = setInterval(() => {
            if (
                window.editorAPI &&
                typeof window.editorAPI.loadValue === "function"
            ) {
                clearInterval(check);
                resolve();
            }
        }, 50);
    });
}

// await waitForEditorAPI();
// window.editorAPI.loadValue(await window.toCurrent(fileStore[name] ?? ""));
window.renderSidebar = renderSidebar;
function isTextFile(file) {
    const textMimes = [
        "text/",
        "application/json",
        "application/javascript",
        "application/xml",
        "application/ecmascript",
    ];
    const textExtensions =
        /\.(txt|json|js|css|html|htm|xml|md|csv|svg|yaml|yml|log|tex|typ|rst|asciidoc|adoc|org|wiki|rtf|bib)$/i;
    return (
        textMimes.some((mime) => file.type.startsWith(mime)) ||
        textExtensions.test(file.name)
    );
}

function uploadFile(file) {
    const reader = new FileReader();
    reader.onload = (e) => putFile(file.name, e.target.result);
    reader[isTextFile(file) ? "readAsText" : "readAsDataURL"](file);
}
// Button click handler
document.getElementById("uploadBtn").onclick = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.onchange = (e) => {
        const file = e.target.files[0];
        if (file) uploadFile(file);
    };
    input.click();
};
