export async function instantiate(module, imports = {}) {
  const adaptedImports = {
    env: Object.assign(Object.create(globalThis), imports.env || {}, {
      abort(message, fileName, lineNumber, columnNumber) {
        // ~lib/builtins/abort(~lib/string/String | null?, ~lib/string/String | null?, u32?, u32?) => void
        message = __liftString(message >>> 0);
        fileName = __liftString(fileName >>> 0);
        lineNumber = lineNumber >>> 0;
        columnNumber = columnNumber >>> 0;
        (() => {
          // @external.js
          throw Error(`${message} in ${fileName}:${lineNumber}:${columnNumber}`);
        })();
      },
    }),
  };
  const { exports } = await WebAssembly.instantiate(module, adaptedImports);
  const memory = exports.memory || imports.env.memory;
  const adaptedExports = Object.setPrototypeOf({
    heightPtr() {
      // assembly/index/heightPtr() => usize
      return exports.heightPtr() >>> 0;
    },
    grassPtr() {
      // assembly/index/grassPtr() => usize
      return exports.grassPtr() >>> 0;
    },
    treePtr() {
      // assembly/index/treePtr() => usize
      return exports.treePtr() >>> 0;
    },
    agentXPtr() {
      // assembly/index/agentXPtr() => usize
      return exports.agentXPtr() >>> 0;
    },
    agentZPtr() {
      // assembly/index/agentZPtr() => usize
      return exports.agentZPtr() >>> 0;
    },
    agentYPtr() {
      // assembly/index/agentYPtr() => usize
      return exports.agentYPtr() >>> 0;
    },
    agentHeadingPtr() {
      // assembly/index/agentHeadingPtr() => usize
      return exports.agentHeadingPtr() >>> 0;
    },
    agentEnergyPtr() {
      // assembly/index/agentEnergyPtr() => usize
      return exports.agentEnergyPtr() >>> 0;
    },
    agentKindPtr() {
      // assembly/index/agentKindPtr() => usize
      return exports.agentKindPtr() >>> 0;
    },
    generation() {
      // assembly/index/generation() => u32
      return exports.generation() >>> 0;
    },
  }, exports);
  function __liftString(pointer) {
    if (!pointer) return null;
    const
      end = pointer + new Uint32Array(memory.buffer)[pointer - 4 >>> 2] >>> 1,
      memoryU16 = new Uint16Array(memory.buffer);
    let
      start = pointer >>> 1,
      string = "";
    while (end - start > 1024) string += String.fromCharCode(...memoryU16.subarray(start, start += 1024));
    return string + String.fromCharCode(...memoryU16.subarray(start, end));
  }
  return adaptedExports;
}
