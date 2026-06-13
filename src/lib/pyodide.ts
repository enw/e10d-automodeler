let pyodideInstance: any = null
let initPromise: Promise<void> | null = null

export async function initPyodide(): Promise<void> {
  if (pyodideInstance) return
  if (initPromise) return initPromise

  initPromise = (async () => {
    const { loadPyodide } = await import('pyodide')
    pyodideInstance = await loadPyodide({
      indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.1/full/',
    })
    await pyodideInstance.loadPackage(['scipy', 'numpy'])
    await pyodideInstance.runPythonAsync(`
import numpy as np
import scipy.optimize as opt
assert hasattr(opt, 'differential_evolution')
print('Pyodide ready with scipy:', scipy.__version__)
    `)
  })()

  return initPromise
}

export function getPyodide() {
  if (!pyodideInstance) throw new Error('Pyodide not initialized. Call initPyodide() first.')
  return pyodideInstance
}

export async function runPython(code: string, globals?: Record<string, any>): Promise<any> {
  const pyodide = getPyodide()
  if (globals) {
    Object.entries(globals).forEach(([key, val]) => {
      pyodide.globals.set(key, val)
    })
  }
  return pyodide.runPythonAsync(code)
}