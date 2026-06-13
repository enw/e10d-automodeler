let pyodideInstance = null;
let initPromise = null;
const INIT_TIMEOUT_MS = 30000;
const RUN_TIMEOUT_MS = 10000;
function withTimeout(promise, ms, label) {
    return Promise.race([
        promise,
        new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)),
    ]);
}
export async function initPyodide() {
    if (pyodideInstance)
        return;
    if (initPromise)
        return initPromise;
    initPromise = (async () => {
        const { loadPyodide } = await import('pyodide');
        pyodideInstance = await withTimeout(loadPyodide({ indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.1/full/' }), INIT_TIMEOUT_MS, 'Pyodide load');
        await withTimeout(pyodideInstance.loadPackage(['scipy', 'numpy']), INIT_TIMEOUT_MS, 'Pyodide package load');
        await withTimeout(pyodideInstance.runPythonAsync(`
import numpy as np
import scipy.optimize as opt
assert hasattr(opt, 'differential_evolution')
print('Pyodide ready with scipy:', scipy.__version__)
      `), INIT_TIMEOUT_MS, 'Pyodide init script');
    })();
    try {
        await initPromise;
    }
    catch (e) {
        initPromise = null;
        pyodideInstance = null;
        throw new Error(`Pyodide initialization failed: ${e instanceof Error ? e.message : String(e)}`);
    }
}
export function getPyodide() {
    if (!pyodideInstance)
        throw new Error('Pyodide not initialized. Call initPyodide() first.');
    return pyodideInstance;
}
export async function runPython(code, globals) {
    const pyodide = getPyodide();
    if (globals) {
        Object.entries(globals).forEach(([key, val]) => {
            pyodide.globals.set(key, val);
        });
    }
    try {
        return await withTimeout(pyodide.runPythonAsync(code), RUN_TIMEOUT_MS, 'Python execution');
    }
    catch (e) {
        throw new Error(`Python execution failed: ${e instanceof Error ? e.message : String(e)}`);
    }
}
export function disposePyodide() {
    if (pyodideInstance) {
        try {
            pyodideInstance.FS.unmount('/');
        }
        catch {
            // ignore cleanup errors
        }
        pyodideInstance = null;
        initPromise = null;
    }
}
