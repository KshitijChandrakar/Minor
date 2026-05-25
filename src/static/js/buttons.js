import { fileStore, mainFile, activeFile, renderSidebar } from "./files.js";
const buttonOptions = ["Typst", "Markdown", "LaTeX", "HTML"];

// Exposed globally so main.js debouncedHandler can read it
window.formatMap = {
    Typst: "typst",
    Markdown: "markdown-auto_identifiers",
    LaTeX: "latex-auto_identifiers",
    HTML: "html-auto_identifiers",
};

window.currentState = "Typst";

function updateButtonStyles() {
    document.querySelectorAll(".state-btn").forEach((button) => {
        if (button.textContent === window.currentState) {
            button.classList.add("selected_button");
            const buttonGroup = document.getElementById("button-container");
            const selectedIndex = buttonOptions.indexOf(window.currentState);
            const buttons = document.querySelectorAll(".regular_button");
            if (buttonGroup && buttonOptions.length > 0) {
                const slider = buttonGroup.querySelector(".button-selection");
                if (slider) {
                    // Get the selected button element
                    const selectedButton = document.querySelector(
                        ".state-btn.selected_button",
                    );

                    if (selectedButton) {
                        // Calculate the button's position and width
                        const buttonRect =
                            selectedButton.getBoundingClientRect();
                        const containerRect =
                            buttonGroup.getBoundingClientRect();

                        // Set slider width to match the button
                        slider.style.width = `${buttonRect.width}px`;

                        // Calculate left position based on button's position relative to container
                        const leftPosition =
                            buttonRect.left - containerRect.left;
                        slider.style.left = `${leftPosition}px`;
                    }
                }
            }
        } else {
            button.classList.remove("selected_button");
        }
    });
}

const buttonContainer = document.getElementById("button-container");
buttonOptions.forEach((option) => {
    const button = document.createElement("button");
    button.textContent = option;
    button.className = "state-btn regular_button";
    button.addEventListener("click", () => setState(option));
    buttonContainer.appendChild(button);
});

updateButtonStyles();

async function setState(newState) {
    window.currentState = newState;

    // let currentText = await window.toJSON(window.editorAPI.getValue());
    // fileStore[activeFile] = currentText;
    window.saveFileToFilestore();
    updateButtonStyles();
    let a = await window.toCurrent(fileStore[activeFile] ?? "", newState);

    console.log("New State set to", newState, "Converted", fileStore[activeFile], "To", a, window.formatMap[window.currentState]);
    window.editorAPI.loadValue(a);

    renderSidebar();
}
