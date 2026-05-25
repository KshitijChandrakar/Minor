// ─── Pandoc loading ──────────────────────────────────────────────────────────
let pandocReadyPromise = null;
export let onFormatsLoaded = null;

export function loadPandoc() {
    if (pandocReadyPromise) return pandocReadyPromise;

    pandocReadyPromise = (async () => {
        const { createPandocInstance } = await import("/static/js/core.js");
        const response = await fetch("/static/js/pandoc.wasm");
        const wasmBinary = await response.arrayBuffer();
        const { convert, query, pandoc } =
            await createPandocInstance(wasmBinary);
        window.pandocModule = { convert, query, pandoc };

        const pandocVersion = await query({ query: "version" });
        const inputFormats = await query({ query: "input-formats" });
        const outputFormats = await query({ query: "output-formats" });

        if (onFormatsLoaded) onFormatsLoaded(inputFormats, outputFormats);
    })();

    return pandocReadyPromise;
}

export function toTypst(text1) {
    if (text1.length === 0) return Promise.resolve(text1);
    return window.pandocModule
        .convert(
            {
                from: "json",
                to: "typst",
                "output-file": "output.txt",
            },
            text1,
        )
        .then((result) => result.files["output.txt"].text())
        .then((text) => {
            return text;
        })
        .catch((error) => {
            console.error("Conversion failed:", error);
            return null;
        });
}
export function toJSON(text1) {
    if (text1.length === 0) return Promise.resolve(text1);
    return window.pandocModule
        .convert(
            {
                from: window.formatMap[window.currentState],
                to: "json",
                "output-file": "output.txt",
            },
            text1,
        )
        .then((result) => result.files["output.txt"].text())
        .then((text) => {
            return text;
        })
        .catch((error) => {
            console.error("Conversion failed:", error);
            return null;
        });
}

export function toCurrent(text1, currentState1 = null) {
    if (text1.length === 0) return Promise.resolve(text1);
    if (currentState1 === null) {
        currentState1 = window.currentState;
    }
    // console.log("Current State converting from json to", currentState1, "text", text1);
    return window.pandocModule
        .convert(
            {
                from: "json",
                to: window.formatMap[currentState1],
                "output-file": "output.txt",
            },
            text1,
        )
        .then((result) => result.files["output.txt"].text())
        .then((text) => {
            return text;
        })
        .catch((error) => {
            console.error("Conversion failed:", error);
            return null;
        });
}

window.toCurrent = toCurrent;
window.toJSON = toJSON;
window.toTypst = toTypst;
