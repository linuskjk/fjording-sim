const PYODIDE_MODULE = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/pyodide.mjs";
const PYODIDE_INDEX = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
let runtimePromise = null;

async function getPythonRuntime() {
  if (!runtimePromise) {
    runtimePromise = import(/* @vite-ignore */ PYODIDE_MODULE).then(({ loadPyodide }) =>
      loadPyodide({ indexURL: PYODIDE_INDEX })
    );
  }
  try {
    return await runtimePromise;
  } catch (error) {
    // Allow a later Run attempt to retry if the first CDN load failed.
    runtimePromise = null;
    throw error;
  }
}

self.addEventListener("message", async (event) => {
  const { id, python } = event.data || {};
  if (!Number.isInteger(id) || typeof python !== "string") return;

  try {
    self.postMessage({ id, type: "status", message: "INITIALIZING PYTHON" });
    const pyodide = await getPythonRuntime();
    self.postMessage({ id, type: "status", message: "PYTHON READY" });

    // Avoid automatically downloading large scientific packages. This keeps
    // the in-game workstation lightweight; the Python standard library works.

    const output = [];
    const MAX_OUTPUT_CHARS = 65536;
    let outputChars = 0;
    let outputTruncated = false;
    const appendOutput = (line) => {
      const text = String(line);
      const remaining = MAX_OUTPUT_CHARS - outputChars;
      if (remaining > 0) {
        const part = text.slice(0, remaining);
        output.push(part);
        outputChars += part.length;
      }
      if (text.length > remaining) outputTruncated = true;
    };
    pyodide.setStdout({ batched: appendOutput });
    pyodide.setStderr({ batched: appendOutput });
    pyodide.setStdin({ error: true });

    const result = await pyodide.runPythonAsync(python);
    if (result !== undefined && result !== null) {
      appendOutput(String(result));
      result?.destroy?.();
    }
    self.postMessage({ id, type: "result", ok: true, output: `${output.join("\n")}${outputTruncated ? "\n[Output truncated at 64 KB]" : ""}` });
  } catch (error) {
    self.postMessage({
      id,
      type: "result",
      ok: false,
      output: String(error?.stack || error?.message || error).slice(0, 65536),
    });
  }
});
