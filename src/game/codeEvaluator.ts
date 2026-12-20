export type ProgrammingLanguage = 'python' | 'cpp' | 'php' | 'c';

export interface CodeTestCase {
  args: unknown[];
  expected: unknown;
  description?: string;
}

export interface CodeTestResult {
  index: number;
  description: string;
  passed: boolean;
  argsDisplay: string;
  expectedDisplay: string;
  actualDisplay: string;
  stdout: string;
  error?: string;
}

export interface CodeEvaluationResult {
  compiled: boolean;
  allPassed: boolean;
  passedCount: number;
  totalCount: number;
  compileError?: string;
  results: CodeTestResult[];
}

export const LANGUAGE_DISPLAY_NAMES: Record<ProgrammingLanguage, string> = {
  python: 'Python 3',
  cpp: 'C++17',
  php: 'PHP 8',
  c: 'C (C11)',
};

function cloneValue<T>(val: T): T {
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) return val.map((item) => cloneValue(item)) as unknown as T;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
    out[k] = cloneValue(v);
  }
  return out as T;
}

export function formatCodeValue(val: unknown): string {
  if (val === undefined) return 'undefined (no return value)';
  if (val === null) return 'null';
  if (typeof val === 'string') return JSON.stringify(val);
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a === 'number' && typeof b === 'number') {
    if (Number.isNaN(a) && Number.isNaN(b)) return true;
    return Math.abs(a - b) < 1e-6;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!valuesEqual(a[i], b[i])) return false;
    }
    return true;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a as Record<string, unknown>);
    const kb = Object.keys(b as Record<string, unknown>);
    if (ka.length !== kb.length) return false;
    return ka.every((k) =>
      valuesEqual((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])
    );
  }
  return false;
}

function mapOutsideStrings(
  src: string,
  replacer: (codeChunk: string) => string
): string {
  let out = '';
  let i = 0;
  let chunkStart = 0;
  const n = src.length;

  while (i < n) {
    const ch = src[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      if (i > chunkStart) {
        out += replacer(src.slice(chunkStart, i));
      }
      const quote = ch;
      let j = i + 1;
      while (j < n) {
        if (src[j] === '\\') {
          j += 2;
          continue;
        }
        if (src[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      out += src.slice(i, j);
      i = j;
      chunkStart = j;
    } else {
      i += 1;
    }
  }
  if (chunkStart < n) {
    out += replacer(src.slice(chunkStart));
  }
  return out;
}

function stripCommentsPreserveStrings(
  src: string,
  style: 'hash' | 'cstyle' | 'php'
): string {
  let out = '';
  let i = 0;
  const n = src.length;

  while (i < n) {
    const ch = src[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      const quote = ch;
      const triple =
        style === 'hash' &&
        (quote === '"' || quote === "'") &&
        src.slice(i, i + 3) === quote.repeat(3);
      if (triple) {
        const endIdx = src.indexOf(quote.repeat(3), i + 3);
        const stop = endIdx === -1 ? n : endIdx + 3;
        out += JSON.stringify(src.slice(i + 3, endIdx === -1 ? n : endIdx));
        i = stop;
        continue;
      }
      let j = i + 1;
      while (j < n) {
        if (src[j] === '\\') {
          j += 2;
          continue;
        }
        if (src[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      out += src.slice(i, j);
      i = j;
      continue;
    }

    if ((style === 'hash' || style === 'php') && ch === '#') {
      while (i < n && src[i] !== '\n') i += 1;
      continue;
    }

    if ((style === 'cstyle' || style === 'php') && ch === '/' && src[i + 1] === '/') {
      while (i < n && src[i] !== '\n') i += 1;
      continue;
    }

    if ((style === 'cstyle' || style === 'php') && ch === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2);
      if (end === -1) break;
      const newlines = src.slice(i, end + 2).replace(/[^\n]/g, '');
      out += newlines;
      i = end + 2;
      continue;
    }

    out += ch;
    i += 1;
  }

  return out;
}

function injectLoopGuards(jsCode: string): string {
  return mapOutsideStrings(jsCode, (chunk) =>
    chunk
      .replace(/\b(for\s*\([^)]*\)\s*\{)/g, '$1 _tick();')
      .replace(/\b(while\s*\([^)]*\)\s*\{)/g, '$1 _tick();')
      .replace(/\bdo\s*\{/g, 'do { _tick();')
  );
}

function splitTopLevelCommas(str: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inQuote: string | null = null;
  let start = 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (inQuote) {
      if (ch === '\\') i++;
      else if (ch === inQuote) inQuote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inQuote = ch;
    } else if (ch === '(' || ch === '[' || ch === '{') {
      depth++;
    } else if (ch === ')' || ch === ']' || ch === '}') {
      depth--;
    } else if (ch === ',' && depth === 0) {
      parts.push(str.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = str.slice(start).trim();
  if (tail) parts.push(tail);
  return parts;
}

// ============================================================================
// PYTHON TRANSPILER
// ============================================================================

function replaceLeftAssocIntDiv(input: string, opToken: '//' | '/'): string {
  let out = input;
  let guard = 0;
  while (guard++ < 40) {
    const idx = out.indexOf(opToken);
    if (idx === -1) break;

    let lEnd = idx - 1;
    while (lEnd >= 0 && out[lEnd] === ' ') lEnd--;
    if (lEnd < 0) break;

    let lStart = lEnd;
    let depth = 0;
    while (lStart >= 0) {
      const ch = out[lStart];
      if (ch === ')' || ch === ']') {
        depth++;
      } else if (ch === '(' || ch === '[') {
        if (depth === 0) {
          lStart++;
          break;
        }
        depth--;
      } else if (depth === 0) {
        if (ch === ' ') {
          let prevNonSpace = lStart - 1;
          while (prevNonSpace >= 0 && out[prevNonSpace] === ' ') prevNonSpace--;
          let nextNonSpace = lStart + 1;
          while (nextNonSpace <= lEnd && out[nextNonSpace] === ' ') nextNonSpace++;
          const prevCh = prevNonSpace >= 0 ? out[prevNonSpace] : '';
          const nextCh = nextNonSpace <= lEnd ? out[nextNonSpace] : '';
          const joinsMul =
            prevCh === '*' || prevCh === '%' || nextCh === '*' || nextCh === '%';
          if (!joinsMul) {
            lStart = nextNonSpace;
            break;
          }
        } else if (!/[A-Za-z0-9_.*%]/.test(ch)) {
          lStart++;
          break;
        }
      }
      if (lStart === 0) break;
      lStart--;
    }

    let rStart = idx + opToken.length;
    while (rStart < out.length && out[rStart] === ' ') rStart++;
    if (rStart >= out.length) break;

    let rEnd = rStart;
    let rDepth = 0;
    if (out[rEnd] === '-' || out[rEnd] === '+') rEnd++;
    while (rEnd < out.length) {
      const ch = out[rEnd];
      if (ch === '(' || ch === '[') {
        rDepth++;
      } else if (ch === ')' || ch === ']') {
        if (rDepth === 0) break;
        rDepth--;
      } else if (rDepth === 0 && !/[A-Za-z0-9_.]/.test(ch)) {
        break;
      }
      rEnd++;
    }

    const lhs = out.slice(lStart, lEnd + 1).trim();
    const rhs = out.slice(rStart, rEnd).trim();
    if (!lhs || !rhs) break;
    out = `${out.slice(0, lStart)}_idiv(${lhs}, ${rhs})${out.slice(rEnd)}`;
  }
  return out;
}

function transformPythonExpr(expr: string): string {
  const strings: string[] = [];
  const placeholdered = expr.replace(/(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')/g, (m) => {
    const idx = strings.length;
    strings.push(m);
    return `__PYSTR_${idx}__`;
  });

  let s = replaceLeftAssocIntDiv(placeholdered, '//');
  s = s.replace(
    /\[([^\[\]]+)\]\s*\*\s*(\([^)]+\)|[A-Za-z0-9_.]+)/g,
    'new Array($2).fill($1)'
  );
  s = s.replace(/\bTrue\b/g, 'true');
  s = s.replace(/\bFalse\b/g, 'false');
  s = s.replace(/\bNone\b/g, 'null');
  s = s.replace(/\band\b/g, '&&');
  s = s.replace(/\bor\b/g, '||');
  s = s.replace(
    /([A-Za-z0-9_.\])]+)\s+\bnot\s+in\b\s+([A-Za-z0-9_.\])(\[\]]+)/g,
    '!_in($1, $2)'
  );
  s = s.replace(
    /([A-Za-z0-9_.\])]+)\s+\bin\b\s+([A-Za-z0-9_.\])(\[\]]+)/g,
    '_in($1, $2)'
  );
  s = s.replace(/\bnot\b/g, '!');
  s = s.replace(
    /^(\s*)(.+?)\s+\bif\b\s+(.+?)\s+\belse\b\s+(.+?)$/,
    (_, indent, a, cond, b) => `${indent}(${cond} ? ${a} : ${b})`
  );
  s = s.replace(/\.append\(/g, '.push(');
  s = s.replace(/\.lower\(\)/g, '.toLowerCase()');
  s = s.replace(/\.upper\(\)/g, '.toUpperCase()');
  s = s.replace(/\.strip\(\)/g, '.trim()');
  s = s.replace(/\.isdigit\(\)/g, '.match(/^\\d+$/) !== null');
  s = s.replace(/\.isalpha\(\)/g, '.match(/^[A-Za-z]+$/) !== null');

  return s.replace(/__PYSTR_(\d+)__/g, (_, i) => strings[Number(i)]);
}

function compilePython(userCode: string): { jsBody: string; fnName: string; paramCount: number } {
  const cleaned = stripCommentsPreserveStrings(userCode, 'hash').replace(/\t/g, '    ');
  const lines = cleaned.split('\n');

  let defIndex = -1;
  let fnName = 'solve';
  let rawParams: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^\s*def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*:\s*$/);
    if (m) {
      defIndex = i;
      fnName = m[1];
      rawParams = m[2]
        .split(',')
        .map((p) => p.trim().split(':')[0].split('=')[0].trim())
        .filter(Boolean);
      break;
    }
  }

  if (defIndex === -1) {
    throw new Error('Define a Python function such as `def solve(...):`');
  }

  const outputLines: string[] = [];
  const indentStack: number[] = [];
  let currentFnLocals: Set<string> | null = null;
  let currentFnParamSet = new Set<string>();
  let currentFnInsertIdx = -1;

  const countIndent = (line: string) => line.length - line.trimStart().length;

  const flushLocals = () => {
    if (currentFnLocals && currentFnLocals.size > 0 && currentFnInsertIdx >= 0) {
      const vars = Array.from(currentFnLocals).filter((v) => !currentFnParamSet.has(v));
      if (vars.length > 0) {
        outputLines.splice(currentFnInsertIdx, 0, `let ${vars.join(', ')};`);
      }
    }
    currentFnLocals = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const indent = countIndent(rawLine);

    while (indentStack.length > 0 && indent <= indentStack[indentStack.length - 1]) {
      indentStack.pop();
      outputLines.push('}');
      if (indentStack.length === 0) {
        flushLocals();
      }
    }

    const defMatch = trimmed.match(/^def\s+([A-Za-z_]\w*)\s*\(([^)]*)\)\s*:$/);
    if (defMatch) {
      flushLocals();
      const name = defMatch[1];
      const params = defMatch[2]
        .split(',')
        .map((p) => p.trim().split(':')[0].split('=')[0].trim())
        .filter(Boolean);
      outputLines.push(`function ${name}(${params.join(', ')}) {`);
      indentStack.push(indent);
      currentFnLocals = new Set<string>();
      currentFnParamSet = new Set(params);
      currentFnInsertIdx = outputLines.length;
      continue;
    }

    if (trimmed === 'pass') continue;

    const ifMatch = trimmed.match(/^if\s+(.+):$/);
    if (ifMatch) {
      outputLines.push(`if (${transformPythonExpr(ifMatch[1])}) {`);
      indentStack.push(indent);
      continue;
    }

    const elifMatch = trimmed.match(/^elif\s+(.+):$/);
    if (elifMatch) {
      outputLines.push(`else if (${transformPythonExpr(elifMatch[1])}) {`);
      indentStack.push(indent);
      continue;
    }

    if (/^else\s*:$/.test(trimmed)) {
      outputLines.push('else {');
      indentStack.push(indent);
      continue;
    }

    const whileMatch = trimmed.match(/^while\s+(.+):$/);
    if (whileMatch) {
      outputLines.push(`while (${transformPythonExpr(whileMatch[1])}) { _tick();`);
      indentStack.push(indent);
      continue;
    }

    const forRangeMatch = trimmed.match(/^for\s+([A-Za-z_]\w*)\s+in\s+range\((.+)\)\s*:$/);
    if (forRangeMatch) {
      const loopVar = forRangeMatch[1];
      const rArgs = splitTopLevelCommas(forRangeMatch[2]).map(transformPythonExpr);
      const [startExpr, stopExpr, stepExpr] =
        rArgs.length === 1
          ? ['0', rArgs[0], '1']
          : rArgs.length === 2
            ? [rArgs[0], rArgs[1], '1']
            : [rArgs[0], rArgs[1], rArgs[2]];
      currentFnLocals?.add(loopVar);
      outputLines.push(
        `for (const ${loopVar} of range(${startExpr}, ${stopExpr}, ${stepExpr})) { _tick();`
      );
      indentStack.push(indent);
      continue;
    }

    const forTupleMatch = trimmed.match(/^for\s+([A-Za-z_]\w*)\s*,\s*([A-Za-z_]\w*)\s+in\s+(.+):$/);
    if (forTupleMatch) {
      const [, v1, v2, iterExpr] = forTupleMatch;
      currentFnLocals?.add(v1);
      currentFnLocals?.add(v2);
      outputLines.push(`for (const [${v1}, ${v2}] of ${transformPythonExpr(iterExpr)}) { _tick();`);
      indentStack.push(indent);
      continue;
    }

    const forInMatch = trimmed.match(/^for\s+([A-Za-z_]\w*)\s+in\s+(.+):$/);
    if (forInMatch) {
      const [, loopVar, iterExpr] = forInMatch;
      currentFnLocals?.add(loopVar);
      outputLines.push(`for (const ${loopVar} of ${transformPythonExpr(iterExpr)}) { _tick();`);
      indentStack.push(indent);
      continue;
    }

    if (/^return\b/.test(trimmed)) {
      const expr = trimmed.slice(6).trim();
      outputLines.push(`return ${expr ? transformPythonExpr(expr) : ''};`);
      continue;
    }

    if (trimmed === 'break' || trimmed === 'continue') {
      outputLines.push(`${trimmed};`);
      continue;
    }

    const augMatch = trimmed.match(/^([A-Za-z_]\w*(?:\[[^\]]+\])?)\s*(\/\/=|\+=|-=|\*=|\/=|%=)\s*(.+)$/);
    if (augMatch) {
      const [, lhs, op, rhs] = augMatch;
      if (op === '//=') {
        outputLines.push(`${lhs} = _idiv(${lhs}, ${transformPythonExpr(rhs)});`);
      } else {
        outputLines.push(`${lhs} ${op} ${transformPythonExpr(rhs)};`);
      }
      continue;
    }

    const multiAssign = trimmed.match(/^([A-Za-z_]\w*(?:\s*,\s*[A-Za-z_]\w*)+)\s*=\s*(.+)$/);
    if (multiAssign && !trimmed.includes('==')) {
      const targets = multiAssign[1].split(',').map((t) => t.trim());
      targets.forEach((t) => currentFnLocals?.add(t));
      const rhsItems = splitTopLevelCommas(multiAssign[2]).map(transformPythonExpr);
      outputLines.push(`[${targets.join(', ')}] = [${rhsItems.join(', ')}];`);
      continue;
    }

    const assignMatch = trimmed.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
    if (assignMatch && !trimmed.startsWith('==')) {
      const [, target, rhs] = assignMatch;
      currentFnLocals?.add(target);
      outputLines.push(`${target} = ${transformPythonExpr(rhs)};`);
      continue;
    }

    outputLines.push(`${transformPythonExpr(trimmed)};`);
  }

  while (indentStack.length > 0) {
    indentStack.pop();
    outputLines.push('}');
    if (indentStack.length === 0) {
      flushLocals();
    }
  }
  flushLocals();

  return {
    jsBody: `${outputLines.join('\n')}\nreturn ${fnName};`,
    fnName,
    paramCount: rawParams.length,
  };
}

// ============================================================================
// C / C++ TRANSPILER
// ============================================================================

const C_TYPE_KEYWORDS =
  '(?:(?:const|unsigned|signed|long|short|static)\\s+)*(?:void|int|long\\s+long|long|double|float|bool|char\\s*\\*|char|std::string|string|auto|vector\\s*<[^>]+>|std::vector\\s*<[^>]+>)';

function stripCTypeList(rawParams: string): { names: string[] } {
  const parts = splitTopLevelCommas(rawParams);
  const names: string[] = [];
  for (const p of parts) {
    const cleaned = p
      .replace(/=\s*[^,]+$/, '')
      .replace(/\[\s*\]/g, '')
      .replace(/[&*]/g, ' ')
      .trim();
    if (!cleaned || cleaned === 'void') continue;
    const tokens = cleaned.split(/\s+/);
    names.push(tokens[tokens.length - 1]);
  }
  return { names };
}

function compileCOrCpp(
  userCode: string,
  lang: 'c' | 'cpp'
): { jsBody: string; fnName: string; paramCount: number } {
  let code = stripCommentsPreserveStrings(userCode, 'cstyle');
  code = code.replace(/^\s*#.*$/gm, '');
  code = code.replace(/^\s*using\s+namespace\s+std\s*;\s*$/gm, '');

  const usesFloat = /\b(double|float)\b/.test(code);

  const fnRegex = new RegExp(
    `^\\s*${C_TYPE_KEYWORDS}[\\s*&]+([A-Za-z_]\\w*)\\s*\\(([^)]*)\\)\\s*\\{`,
    'gm'
  );
  const matches: { name: string; params: string[]; index: number }[] = [];
  let m: RegExpExecArray | null;
  while ((m = fnRegex.exec(code)) !== null) {
    const { names } = stripCTypeList(m[2]);
    matches.push({ name: m[1], params: names, index: m.index });
  }

  if (matches.length === 0) {
    throw new Error(
      `Define a ${lang === 'cpp' ? 'C++' : 'C'} function such as \`int solve(...)\``
    );
  }

  const chosen = matches.find((fn) => fn.name === 'solve') ?? matches[matches.length - 1];

  let js = mapOutsideStrings(code, (chunk) => {
    let s = chunk;

    const fnDefPattern = new RegExp(
      `${C_TYPE_KEYWORDS}[\\s*&]+([A-Za-z_]\\w*)\\s*\\(([^)]*)\\)\\s*\\{`,
      'g'
    );
    s = s.replace(fnDefPattern, (_full, name: string, paramsStr: string) => {
      const { names } = stripCTypeList(paramsStr);
      return `function ${name}(${names.join(', ')}) {`;
    });

    const rangeForPattern = new RegExp(
      `for\\s*\\(\\s*(?:${C_TYPE_KEYWORDS})[\\s*&]+([A-Za-z_]\\w*)\\s*:\\s*([^)]+)\\)`,
      'g'
    );
    s = s.replace(rangeForPattern, 'for (const $1 of $2)');

    const varDeclPattern = new RegExp(
      `\\b(${C_TYPE_KEYWORDS})[\\s*&]+([A-Za-z_]\\w*(?:\\s*\\[[^\\]]*\\])?(?:\\s*=\\s*[^,;)]+|\\s*\\([^)]*\\))?(?:\\s*,\\s*[A-Za-z_]\\w*(?:\\s*=\\s*[^,;)]+)?)*)`,
      'g'
    );
    s = s.replace(varDeclPattern, (_full, typeKw: string, declList: string) => {
      let cleanedDecl = declList.replace(/([A-Za-z_]\w*)\s*\[\s*\]\s*=\s*\{([^}]*)\}/g, '$1 = [$2]');
      cleanedDecl = cleanedDecl.replace(/(^|,\s*)([A-Za-z_]\w*)\s*\[[^\]]*\]/g, '$1$2 = []');
      cleanedDecl = cleanedDecl.replace(/\(\s*([^,)]+)\s*,\s*([^)]+)\s*\)/g, ' = new Array($1).fill($2)');
      if (/\bvector\b/.test(typeKw) && !cleanedDecl.includes('=')) {
        cleanedDecl = cleanedDecl.replace(/\b([A-Za-z_]\w*)\b/g, '$1 = []');
      }
      return `let ${cleanedDecl}`;
    });

    s = s.replace(/(=\s*)\{([^{}]+)\}/g, '$1[$2]');
    s = s.replace(/(return\s+)\{([^{}]+)\}/g, '$1[$2]');

    s = s.replace(/\bstd::/g, '');
    s = s.replace(/\.size\(\)/g, '.length');
    s = s.replace(/\.length\(\)/g, '.length');
    s = s.replace(/\.empty\(\)/g, '.length === 0');
    s = s.replace(/\.push_back\(/g, '.push(');
    s = s.replace(/\.pop_back\(\)/g, '.pop()');
    s = s.replace(/\.back\(\)/g, '.at(-1)');
    s = s.replace(/\.front\(\)/g, '[0]');
    s = s.replace(/\bsort\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*\)/g, '$1.sort((a,b)=>a-b)');
    s = s.replace(/\breverse\(\s*([A-Za-z_]\w*)\.begin\(\)\s*,\s*\1\.end\(\)\s*\)/g, '$1.reverse()');

    s = s.replace(/\bcout\s*<<\s*([^;]+);/g, (_f, exprs: string) => {
      const parts = exprs
        .split('<<')
        .map((p) => p.trim())
        .map((p) => (p === 'endl' ? '"\\n"' : p));
      return `_print(${parts.join(', ')});`;
    });

    if (!usesFloat) {
      s = s.replace(/([A-Za-z_]\w*)\s*\/=\s*([^;]+);/g, '$1 = _idiv($1, $2);');
      s = replaceLeftAssocIntDiv(s, '/');
    }

    return s;
  });

  js = injectLoopGuards(js);
  return {
    jsBody: `${js}\nreturn ${chosen.name};`,
    fnName: chosen.name,
    paramCount: chosen.params.length,
  };
}

// ============================================================================
// PHP TRANSPILER
// ============================================================================

function compilePhp(userCode: string): { jsBody: string; fnName: string; paramCount: number } {
  let code = userCode.replace(/<\?php/gi, '').replace(/\?>/g, '');
  code = stripCommentsPreserveStrings(code, 'php');

  const fnMatch = code.match(/\bfunction\s+([A-Za-z_]\w*)\s*\(([^)]*)\)/);
  if (!fnMatch) {
    throw new Error('Define a PHP function such as `function solve($n) { ... }`');
  }
  const fnName = fnMatch[1];
  const paramNames = fnMatch[2]
    .split(',')
    .map((p) => p.trim().replace(/^\$/, '').split('=')[0].trim())
    .filter(Boolean);

  const paramSet = new Set(paramNames.map((p) => `v_${p}`));
  const assignedVars = new Set<string>();

  let js = mapOutsideStrings(code, (chunk) => {
    let s = chunk;
    s = s.replace(
      /\bforeach\s*\(\s*\$([A-Za-z_]\w*)\s+as\s+\$([A-Za-z_]\w*)\s*=>\s*\$([A-Za-z_]\w*)\s*\)/g,
      'for (const [v_$2, v_$3] of Object.entries(v_$1))'
    );
    s = s.replace(
      /\bforeach\s*\(\s*\$([A-Za-z_]\w*)\s+as\s+\$([A-Za-z_]\w*)\s*\)/g,
      'for (const v_$2 of v_$1)'
    );
    s = s.replace(/\belseif\b/g, 'else if');

    s = s.replace(/\$([A-Za-z_]\w*)/g, (_m, name: string) => `v_${name}`);

    const assignRe = /\b(v_[A-Za-z_]\w*)\s*=[^=]/g;
    let am: RegExpExecArray | null;
    while ((am = assignRe.exec(s)) !== null) {
      if (!paramSet.has(am[1])) assignedVars.add(am[1]);
    }
    const forLetRe = /for\s*\(\s*(v_[A-Za-z_]\w*)\s*=/g;
    let fm: RegExpExecArray | null;
    while ((fm = forLetRe.exec(s)) !== null) {
      if (!paramSet.has(fm[1])) assignedVars.add(fm[1]);
    }

    s = s.replace(/([A-Za-z0-9_)\]]|\S)\s+\.\s+([A-Za-z0-9_("$])/g, '$1 + "" + $2');
    s = s.replace(/\.=/g, '+=');
    s = s.replace(/\becho\s+([^;]+);/g, '_print($1);');
    s = s.replace(/\barray\s*\(/g, '_phpArray(');

    return s;
  });

  js = js.replace(/(["'`])\s*\.\s*([A-Za-z_(\d"'`])/g, '$1 + $2');
  js = js.replace(/([A-Za-z0-9_)\]])\s*\.\s*(["'`])/g, '$1 + $2');

  const varsToHoist = Array.from(assignedVars);
  const letDecl = varsToHoist.length > 0 ? `let ${varsToHoist.join(', ')};\n` : '';

  js = injectLoopGuards(js);
  js = js.replace(
    new RegExp(`(function\\s+${fnName}\\s*\\([^)]*\\)\\s*\\{)`),
    `$1\n${letDecl}`
  );

  return {
    jsBody: `${js}\nreturn ${fnName};`,
    fnName,
    paramCount: paramNames.length,
  };
}

// ============================================================================
// PUBLIC EVALUATOR
// ============================================================================

export function evaluateUserCode(
  language: ProgrammingLanguage,
  userCode: string,
  tests: readonly CodeTestCase[]
): CodeEvaluationResult {
  const trimmed = userCode.trim();
  if (!trimmed) {
    return {
      compiled: false,
      allPassed: false,
      passedCount: 0,
      totalCount: tests.length,
      compileError: 'Editor is empty. Write your solution first.',
      results: [],
    };
  }

  let compiledInfo: { jsBody: string; fnName: string; paramCount: number };
  try {
    if (language === 'python') {
      compiledInfo = compilePython(trimmed);
    } else if (language === 'php') {
      compiledInfo = compilePhp(trimmed);
    } else {
      compiledInfo = compileCOrCpp(trimmed, language);
    }
  } catch (err) {
    return {
      compiled: false,
      allPassed: false,
      passedCount: 0,
      totalCount: tests.length,
      compileError: err instanceof Error ? err.message : String(err),
      results: [],
    };
  }

  let stdoutBuffer: string[] = [];
  let loopTicks = 0;

  const runtimeHelpers = {
    _tick: () => {
      loopTicks += 1;
      if (loopTicks > 80_000) {
        throw new Error('Execution timed out (possible infinite loop)');
      }
    },
    _idiv: (a: number, b: number) => {
      if (b === 0) throw new Error('Division by zero');
      return Math.trunc(a / b);
    },
    _in: (item: unknown, col: unknown) => {
      if (typeof col === 'string') return col.includes(String(item));
      if (Array.isArray(col)) return col.some((el) => valuesEqual(el, item));
      if (col && typeof col === 'object') return Object.prototype.hasOwnProperty.call(col, String(item));
      return false;
    },
    _print: (...args: unknown[]) => {
      stdoutBuffer.push(args.map((a) => (typeof a === 'string' ? a : formatCodeValue(a))).join(' '));
    },
    print: (...args: unknown[]) => {
      stdoutBuffer.push(args.map((a) => (typeof a === 'string' ? a : formatCodeValue(a))).join(' '));
    },
    len: (x: string | unknown[] | Record<string, unknown>) =>
      typeof x === 'string' || Array.isArray(x) ? x.length : Object.keys(x).length,
    sum: (arr: number[]) => arr.reduce((a, b) => a + b, 0),
    abs: (x: number) => Math.abs(x),
    min: (...args: unknown[]) =>
      args.length === 1 && Array.isArray(args[0])
        ? Math.min(...(args[0] as number[]))
        : Math.min(...(args as number[])),
    max: (...args: unknown[]) =>
      args.length === 1 && Array.isArray(args[0])
        ? Math.max(...(args[0] as number[]))
        : Math.max(...(args as number[])),
    int: (x: unknown) => Math.trunc(Number(x)),
    float: (x: unknown) => Number(x),
    str: (x: unknown) => String(x),
    bool: (x: unknown) => Boolean(x),
    list: (x: Iterable<unknown>) => Array.from(x),
    sorted: (arr: unknown[], reverse = false) => {
      const copy = [...arr];
      copy.sort((a, b) =>
        typeof a === 'number' && typeof b === 'number'
          ? a - b
          : String(a).localeCompare(String(b))
      );
      return reverse ? copy.reverse() : copy;
    },
    reversed: (arr: unknown[] | string) =>
      typeof arr === 'string' ? arr.split('').reverse().join('') : [...arr].reverse(),
    range: (start: number, stop?: number, step = 1) => {
      const from = stop === undefined ? 0 : start;
      const to = stop === undefined ? start : stop;
      const out: number[] = [];
      if (step === 0) throw new Error('range() step cannot be zero');
      for (let i = from; step > 0 ? i < to : i > to; i += step) {
        out.push(i);
        if (out.length > 50_000) throw new Error('range() exceeded safety limit');
      }
      return out;
    },
    enumerate: (arr: unknown[]) => arr.map((v, i) => [i, v]),
    ord: (c: string) => c.charCodeAt(0),
    chr: (n: number) => String.fromCharCode(n),
    strlen: (s: string) => s.length,
    tolower: (c: string) => c.toLowerCase(),
    toupper: (c: string) => c.toUpperCase(),
    isdigit: (c: string) => /^\d$/.test(c),
    isalpha: (c: string) => /^[A-Za-z]$/.test(c),
    isalnum: (c: string) => /^[A-Za-z0-9]$/.test(c),
    pow: (a: number, b: number) => Math.pow(a, b),
    sqrt: (a: number) => Math.sqrt(a),
    floor: (a: number) => Math.floor(a),
    ceil: (a: number) => Math.ceil(a),
    INT_MAX: 2147483647,
    INT_MIN: -2147483648,
    count: (arr: unknown[] | Record<string, unknown>) =>
      Array.isArray(arr) ? arr.length : Object.keys(arr).length,
    array_sum: (arr: number[]) => arr.reduce((a, b) => a + b, 0),
    array_reverse: (arr: unknown[]) => [...arr].reverse(),
    array_push: (arr: unknown[], ...vals: unknown[]) => arr.push(...vals),
    array_pop: (arr: unknown[]) => arr.pop(),
    array_shift: (arr: unknown[]) => arr.shift(),
    in_array: (needle: unknown, haystack: unknown[]) =>
      haystack.some((item) => valuesEqual(item, needle)),
    strrev: (s: string) => s.split('').reverse().join(''),
    strtolower: (s: string) => s.toLowerCase(),
    strtoupper: (s: string) => s.toUpperCase(),
    trim: (s: string) => s.trim(),
    str_split: (s: string) => s.split(''),
    explode: (sep: string, s: string) => s.split(sep),
    implode: (sep: string, arr: unknown[]) => arr.join(sep),
    intdiv: (a: number, b: number) => {
      if (b === 0) throw new Error('Division by zero');
      return Math.trunc(a / b);
    },
    substr: (s: string, start: number, len?: number) =>
      len === undefined ? s.slice(start) : s.slice(start, start + len),
    _phpArray: (...items: unknown[]) => items,
  };

  const sandboxShadowNames = [
    'window',
    'document',
    'globalThis',
    'self',
    'fetch',
    'XMLHttpRequest',
    'WebSocket',
    'Function',
    'localStorage',
    'sessionStorage',
    'process',
    'require',
  ];

  if (/\b(?:eval|Function|import|require|process|globalThis|window|document)\b/.test(trimmed)) {
    return {
      compiled: false,
      allPassed: false,
      passedCount: 0,
      totalCount: tests.length,
      compileError: 'Restricted identifier used in solution.',
      results: [],
    };
  }

  const helperNames = Object.keys(runtimeHelpers);
  const helperValues = Object.values(runtimeHelpers);

  let userFn: (...args: unknown[]) => unknown;
  try {
    const factory = new Function(
      ...sandboxShadowNames,
      ...helperNames,
      `"use strict";\n${compiledInfo.jsBody}`
    );
    userFn = factory(
      ...sandboxShadowNames.map(() => undefined),
      ...helperValues
    );
    if (typeof userFn !== 'function') {
      throw new Error(`Function \`${compiledInfo.fnName}\` could not be resolved.`);
    }
  } catch (err) {
    return {
      compiled: false,
      allPassed: false,
      passedCount: 0,
      totalCount: tests.length,
      compileError: err instanceof Error ? err.message : String(err),
      results: [],
    };
  }

  const results: CodeTestResult[] = [];
  let passedCount = 0;

  for (let i = 0; i < tests.length; i++) {
    const tc = tests[i];
    stdoutBuffer = [];
    loopTicks = 0;

    let callArgs = tc.args.map((a) => cloneValue(a));
    if (
      (language === 'c' || language === 'cpp') &&
      callArgs.length === 1 &&
      Array.isArray(callArgs[0]) &&
      compiledInfo.paramCount === 2
    ) {
      callArgs = [callArgs[0], callArgs[0].length];
    }

    const argsDisplay = tc.args.map(formatCodeValue).join(', ');
    const expectedDisplay = formatCodeValue(tc.expected);
    const description = tc.description ?? `Test Case ${i + 1}`;

    try {
      const actual = userFn(...callArgs);
      const passed = valuesEqual(actual, tc.expected);
      if (passed) passedCount += 1;
      results.push({
        index: i + 1,
        description,
        passed,
        argsDisplay,
        expectedDisplay,
        actualDisplay: formatCodeValue(actual),
        stdout: stdoutBuffer.join('\n'),
      });
    } catch (err) {
      results.push({
        index: i + 1,
        description,
        passed: false,
        argsDisplay,
        expectedDisplay,
        actualDisplay: 'Runtime Error',
        stdout: stdoutBuffer.join('\n'),
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return {
    compiled: true,
    allPassed: passedCount === tests.length && tests.length > 0,
    passedCount,
    totalCount: tests.length,
    results,
  };
}
