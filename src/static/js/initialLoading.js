import { loadPandoc } from "./PandocLoader.js";
import { loadTypst } from "./TypstLoader.js";
import { fetchInitialFiles, fileStore, mainFile } from "./files.js";
import { waitForEditorAPI } from "./editor.js";
import { SidebarManager } from "./sidebar.js";
import { previewSvg } from "./main.js";

window.projectId = window.location.pathname.match(/\/editor\/([^\/?#]+)/)?.[1];

const sidebarManager = new SidebarManager();
sidebarManager.toggleSidebar("files");

// -- Load Pandoc and Typst, then wait for EditorAPI, then fetch files
loadPandoc()
    .then(() => {
        console.log("loaded Pandoc");
        return loadTypst();
    })
    .then(() => {
        console.log("Loaded Typst");
        previewSvg(fileStore[mainFile] ?? "");
        return waitForEditorAPI;
    })
    .then((editorAPI) => {
        console.log("EditorAPI is ready!", editorAPI);
        return fetchInitialFiles();
    })
    .then(() => {
        // Load the content of the main file into the editor
        console.log("Got server's Filestore", fileStore);
        return window.toCurrent(fileStore[mainFile]);
    })
    .then((result) => {
        window.editorAPI.loadValue(result);
        console.log("Loaded value into editor", result);
        window.renderSidebar();
        console.log("Rendered Sidebar");
        previewSvg(result);
    })
    .catch((error) => {
        console.warn("Initialisation failed", error);
    });
