# -*- coding: utf-8 -*-
"""
将 Doc2X 导出的《习题册+答案册》LaTeX 解析结果同步到网站练习（强化训练）的答案与解析。

用法：
  python tools/convert-tex/sync-exercise-answers.py [导出解压目录] [--dry-run]
默认读取环境变量 SYNC_TEX_ROOT 或 ../../必修一习题册+答案册 LaTeX导出（解压后的章节目录）
"""
import re, os, sys, glob, json

HERE = os.path.dirname(os.path.abspath(__file__))
PROJ = os.path.abspath(os.path.join(HERE, '..', '..'))
CONTENT = os.path.join(PROJ, 'src', 'content', 'bixiu1')

DEFAULT_ROOT = os.environ.get('SYNC_TEX_ROOT') or os.path.abspath(os.path.join(
    PROJ, '..', '必修一习题册+答案册 LaTeX导出'))

# ---------------- LaTeX (Doc2X) 解析 ----------------

def normalize_lines(chunk):
    out = []
    for raw in chunk.splitlines():
        line = raw.strip()
        if not line:
            continue
        if re.match(r'^\\section\*\{.*\}$', line):
            continue
        line = re.sub(r'\\verb\|(.*?)\|', r'\1', line)
        line = re.sub(r'^\\noindent\s*', '', line)
        line = re.sub(r'\\\\\s*$', '', line).strip()
        if not line or line == r'\mbox{}' or line == r'\hspace*{3em}':
            continue
        out.append(line)
    return out


def parse_chunk(chunk):
    lines = normalize_lines(chunk)
    batches = []
    problems = []
    cur = None
    state = 'idle'
    last_num = 0

    def start_problem(num, rest):
        nonlocal cur, state, last_num
        cur = {'num': num, 'stem': [rest] if rest else [], 'answer': []}
        problems.append(cur)
        state = 'stem'
        last_num = num

    def start_batch(num, rest):
        nonlocal batches, problems
        if problems:
            batches.append(problems)
        problems = []
        start_problem(num, rest)

    for line in lines:
        m = re.match(r'^(\d+)\s*[.．](?!\d)\s*(.*)$', line)
        if m:
            num = int(m.group(1))
            rest = m.group(2).strip()
            if state == 'idle':
                if num == 1:
                    start_problem(num, rest)
                continue
            if state == 'stem':
                if num == last_num:
                    cur['answer'].append(rest)
                    state = 'answer'
                else:
                    cur['stem'].append(line)
                continue
            if state == 'answer':
                if num == last_num + 1:
                    start_problem(num, rest)
                elif num == 1:
                    start_batch(num, rest)
                else:
                    cur['answer'].append(line)
                continue
        if state == 'stem' and cur is not None:
            pat = re.compile(r'(?<![\d.])%d\.(?!\d)\s*' % cur['num'])
            mm = pat.search(line)
            if mm and mm.start() > 0:
                before = line[:mm.start()].strip()
                after = line[mm.end():].strip()
                if before:
                    cur['stem'].append(before)
                if after:
                    cur['answer'].append(after)
                    state = 'answer'
                continue
            cur['stem'].append(line)
        elif state == 'answer' and cur is not None:
            cur['answer'].append(line)
    if problems:
        batches.append(problems)
    return batches


def get_chunks(tex):
    body = tex.split(r'\begin{document}')[1].split(r'\end{document}')[0]
    return re.split(r'\\section\*\{强化训练\}', body)[1:]


def load_all_tex(root):
    """返回 {chN: [ [problem,...], ... ]}，problem 的 answer 字段为纯文本行列表"""
    result = {}
    dirs = sorted(glob.glob(os.path.join(root, '第*')))
    for chdir in dirs:
        if not os.path.isdir(chdir):
            continue
        name = os.path.basename(chdir)
        mch = re.match(r'第(\d)', name)
        if not mch:
            continue
        ch = 'ch' + mch.group(1)
        texs = glob.glob(os.path.join(chdir, '*.tex'))
        if not texs:
            # 兼容多一层目录
            texs = glob.glob(os.path.join(chdir, '**', '*.tex'), recursive=True)
        if not texs:
            continue
        tex = open(texs[0], encoding='utf-8').read()
        chunks = get_chunks(tex)
        secs = []
        if ch == 'ch0':
            for chunk in chunks:
                secs.append(sum(parse_chunk(chunk), []))
        elif ch == 'ch5':
            for i, chunk in enumerate(chunks, 1):
                batches = parse_chunk(chunk)
                if i == 6:
                    secs.append(sum(batches, []))
                elif i == 7:
                    for b in batches:
                        secs.append(b)
                else:
                    secs.append(sum(batches, []))
        else:
            for chunk in chunks:
                secs.append(sum(parse_chunk(chunk), []))
        result[ch] = secs
    return result


# ---------------- Doc2X LaTeX → 网站 Markdown ----------------

CIRCLED = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳'


def circled(n):
    return CIRCLED[n - 1] if 1 <= n <= len(CIRCLED) else f'({n})'


def convert_tabular(s):
    def repl(m):
        body = m.group(1)
        body = re.sub(r'\\cline\{[^}]*\}', '\n', body)
        body = body.replace('\\hline', '\n')
        rows = []
        for r in re.split(r'\\\\|\n', body):
            r = r.strip()
            if not r:
                continue
            cells = [c.strip() for c in r.replace('\\&', '__AMP__').split('&')]
            cells = [c.replace('__AMP__', '&').replace('|', r'\vert ') for c in cells]
            rows.append(cells)
        if not rows:
            return ''
        cols = max(len(r) for r in rows)

        def pad(r):
            return (r + [''] * cols)[:cols]

        out = ['| ' + ' | '.join(pad(rows[0])) + ' |',
               '| ' + ' | '.join(['---'] * cols) + ' |']
        for r in rows[1:]:
            out.append('| ' + ' | '.join(pad(r)) + ' |')
        return '\n\n' + '\n'.join(out) + '\n\n'

    # tabular 的列格式可能带 |c|c| 或 p{...} 等
    pat = re.compile(r'\\begin\{tabular\}\{(?:[^{}]|\{[^{}]*\})*\}([\s\S]*?)\\end\{tabular\}')
    return pat.sub(repl, s)


def fix_math_body(m):
    m = re.sub(r'\\circled\{(\d+)\}', lambda x: circled(int(x.group(1))), m)
    m = re.sub(r'\\lt\b', '<', m)
    m = re.sub(r'\\gt\b', '>', m)
    m = re.sub(r'\\vspace\*?\{[^}]*\}', ' ', m)
    m = re.sub(r'\\(?:hspace|hspace\*)\{[^}]*\}', r'\;', m)
    m = re.sub(r'\\text\{\\hspace\{[^}]*\}\}', r'\\text{ }', m)
    return m


def tex_to_md(src, drop_images=True, drop_captions=True):
    s = (src or '').replace('\r', '')
    # 1. 去掉含 includegraphics 的 center 图片块（保留纯表格 center）
    s = re.sub(r'\\begin\{center\}(?:(?!\\end\{center\})[\s\S])*?\\includegraphics(?:(?!\\end\{center\})[\s\S])*?\\end\{center\}', '\n', s)
    s = re.sub(r'\\includegraphics(?:\[[^\]]*\])?\{[^}]*\}', '', s)
    # 2. 表格（去掉 adjustbox 包裹，再转 tabular）
    s = re.sub(r'\\adjustbox\{[^}]*\}\{', '', s)
    s = convert_tabular(s)
    # 3. 清理 LaTeX 环境/间距
    s = re.sub(r'\\begin\{center\}|\\end\{center\}', '', s)
    s = re.sub(r'\\begin\{minipage\}\{[^}]*\}|\\end\{minipage\}', '', s)
    s = re.sub(r'\\adjustbox\{[^}]*\}', '', s)
    s = re.sub(r'\\cline\{[^}]*\}', '', s)
    s = re.sub(r'\\hline', '', s)
    s = re.sub(r'\\rule\{[^}]*\}\{[^}]*\}', '', s)
    s = re.sub(r'\\phantom\{[^}]*\}', '', s)
    s = re.sub(r'\\(?:hspace|vspace)\*?\{[^}]*\}', ' ', s)
    s = re.sub(r'\\HRule|\\newpage|\\clearpage|\\vfill|\\hfill', '', s)
    # 4. 块级公式 \[ ... \]
    s = re.sub(r'(?<!\\)\\\[([\s\S]*?)\\\]', lambda m: '\n\n$$\n' + fix_math_body(m.group(1)).strip() + '\n$$\n\n', s)
    # 5. 行内公式 \( ... \)
    s = re.sub(r'\\\(([\s\S]*?)\\\)', lambda m: '$' + fix_math_body(m.group(1)).replace('\n', ' ').strip() + '$', s)
    # 6. 文本格式
    s = re.sub(r'\\textbf\{([^{}]*)\}', r'**\1**', s)
    s = re.sub(r'\\emph\{([^{}]*)\}', r'*\1*', s)
    s = re.sub(r'\\(?:noindent|indent|par)\b', '', s)
    s = re.sub(r'\\circled\{(\d+)\}', lambda x: circled(int(x.group(1))), s)
    s = re.sub(r'\\mbox\{\}', '', s)
    s = s.replace('~', ' ')
    # 7. 清理插图残留图注（“图1 图2”“A B”等整行）
    lines = []
    for line in s.splitlines():
        t = line.strip()
        if drop_images and t in ('{', '}'):
            continue
        if drop_captions and t and (
            re.fullmatch(r'(?:图\s*\d+\s*)+', t)
            or re.fullmatch(r'(?:[A-D]\s*)+', t)
        ):
            continue
        lines.append(line.rstrip())
    s = '\n'.join(lines)
    s = re.sub(r'[ \t]+\n', '\n', s)
    s = re.sub(r'\n{3,}', '\n\n', s)
    return s.strip()


def extract_answer_analysis(raw, ch, si, pi):
    raw = raw.strip()
    marker = re.compile(r'(^|\n)\s*(解析|分析|解法\s*\d*|证法\s*\d*|解|证明|答)\s*[:：]')
    m = marker.search(raw)
    if not m:
        return None
    word = m.group(2)
    prefix = raw[:m.start()].strip()
    body = raw[m.end():].strip()
    ans_md = tex_to_md(prefix, drop_captions=False).strip()
    if word.startswith('解析') or word.startswith('分析'):
        analysis_src = body
    elif word in ('解', '证明', '答'):
        analysis_src = body
    else:
        # 解法 1 / 证法 1 等：保留小标题
        analysis_src = f'**{word}**：{body}'
    ana_md = tex_to_md(analysis_src).strip()
    if not ans_md:
        if word.startswith('证') or word.startswith('证明'):
            ans_md = '证明见解析'
        else:
            ans_md = '见解析'
    return ans_md, ana_md, word, prefix


# ---------------- 改写网站 Markdown ----------------

def split_problem_blocks(text):
    """按行扫描，返回 (before_part, [(header, inner_lines), ...])，仅切出 :::problem 围栏块"""
    lines = text.splitlines()
    parts = []
    buf = []
    blocks = []
    i = 0
    while i < len(lines):
        if lines[i].startswith(':::problem'):
            if buf:
                parts.append('\n'.join(buf))
                buf = []
            header = lines[i]
            i += 1
            inner = []
            in_sub = False
            while i < len(lines):
                l = lines[i]
                if l.strip() == ':::':
                    if in_sub:
                        inner.append(l)
                        in_sub = False
                        i += 1
                        continue
                    else:
                        i += 1
                        break
                if re.match(r'^:::(?:hint|answer|analysis)\s*$', l.strip()):
                    in_sub = True
                inner.append(l)
                i += 1
            blocks.append((header, inner))
        else:
            buf.append(lines[i])
            i += 1
    if buf:
        parts.append('\n'.join(buf))
    return parts, blocks


def parse_block(header, inner):
    stem, hint, sub = [], [], None
    mode = 'stem'
    for l in inner:
        t = l.strip()
        if t == ':::':
            mode = 'stem' if mode != 'stem' else 'stem'
            sub = None
            continue
        m = re.match(r'^:::(hint|answer|analysis)\s*$', t)
        if m:
            sub = m.group(1)
            continue
        if sub == 'hint':
            hint.append(l)
        elif sub is None and mode == 'stem':
            stem.append(l)
    return '\n'.join(stem).strip(), '\n'.join(hint).strip()


def rebuild_block(header, stem, hint, answer, analysis):
    out = [header, stem]
    if hint:
        out += [':::hint', hint, ':::']
    if answer:
        out += [':::answer', answer, ':::']
    if analysis:
        out += [':::analysis', analysis, ':::']
    out.append(':::')
    return '\n'.join(out)


def sync(dry_run=False):
    root = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else DEFAULT_ROOT
    data = load_all_tex(root)
    total = 0
    changed_files = 0
    missing = []
    for ch in ['ch1', 'ch2', 'ch3', 'ch4', 'ch5']:
        secs = data.get(ch)
        if not secs:
            print('缺少章节数据', ch)
            continue
        for si, sec in enumerate(secs, 1):
            md_path = os.path.join(CONTENT, ch, f's{si}.md')
            if not os.path.exists(md_path):
                print('缺少 md', md_path)
                continue
            text = open(md_path, encoding='utf-8').read()
            idx = text.find('## 强化训练')
            if idx < 0:
                print('缺少强化训练标题', ch, si)
                continue
            head = text[:idx]
            tail = text[idx:]
            # 切出 tail 中所有 problem 块（含强化训练前可能残留的标题等都在 parts 里）
            # 我们需要保持尾部顺序；简单做法：按行重建 tail，仅替换 exercise 块
            lines = tail.splitlines()
            out_lines = []
            i = 0
            ex_idx = 0
            replaced = 0
            while i < len(lines):
                if lines[i].startswith(':::problem'):
                    header = lines[i]
                    i += 1
                    inner = []
                    in_sub = False
                    while i < len(lines):
                        l = lines[i]
                        if l.strip() == ':::':
                            if in_sub:
                                inner.append(l)
                                in_sub = False
                                i += 1
                                continue
                            else:
                                i += 1
                                break
                        if re.match(r'^:::(?:hint|answer|analysis)\s*$', l.strip()):
                            in_sub = True
                        inner.append(l)
                        i += 1
                    if 'kind="exercise"' in header:
                        ex_idx += 1
                        p = sec[ex_idx - 1] if ex_idx - 1 < len(sec) else None
                        stem, hint = parse_block(header, inner)
                        if p is None:
                            # 超出解析题数：原样保留
                            out_lines.append(header)
                            out_lines.extend(inner)
                            out_lines.append(':::')
                            continue
                        raw_ans = '\n'.join(p['answer'])
                        res = extract_answer_analysis(raw_ans, ch, si, ex_idx)
                        if not res:
                            missing.append((ch, si, ex_idx, 'NO_MARKER'))
                            out_lines.append(header)
                            out_lines.extend(inner)
                            out_lines.append(':::')
                            continue
                        ans_md, ana_md, word, prefix = res
                        out_lines.append(rebuild_block(header, stem, hint, ans_md, ana_md))
                        replaced += 1
                        total += 1
                    else:
                        out_lines.append(header)
                        out_lines.extend(inner)
                        out_lines.append(':::')
                else:
                    out_lines.append(lines[i])
                    i += 1
            if ex_idx != len(sec):
                print(f'!!! 数量不一致 {ch} s{si}: md 练习 {ex_idx}, tex {len(sec)}')
            new_text = head + '\n'.join(out_lines)
            # 保障文件尾部换行
            if not new_text.endswith('\n'):
                new_text += '\n'
            if replaced:
                changed_files += 1
                if not dry_run:
                    open(md_path, 'w', encoding='utf-8', newline='\n').write(new_text)
    print(json.dumps({'files': changed_files, 'exercises': total, 'missing': missing[:20], 'missing_count': len(missing)}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    sync('--dry-run' in sys.argv)
