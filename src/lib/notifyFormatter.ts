/**
 * 将通用 Markdown 晨报转换为飞书交互卡片原生元素：
 * 飞书 1.0 卡片 markdown 组件不支持 #/##/### 与 > 引用语法，
 * 因此自动拆分为带原生 hr 分割线与加粗标题的结构化元素，确保全版本飞书 100% 正确渲染。
 */
export function buildFeishuCardPayload(title: string, markdown: string) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const sections: string[][] = [[]];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trimEnd();
    const trimmed = raw.trim();

    if (!trimmed) {
      continue;
    }

    // 一级标题（# xxx）：若在首部与卡片头重复则跳过，否则转为加粗大项
    const h1Match = trimmed.match(/^#\s+(.+)$/);
    if (h1Match) {
      if (i <= 1) continue;
      sections.push([`**${h1Match[1].trim()}**`]);
      continue;
    }

    // 二/三/四级标题（## / ###）：开启新分段并转为加粗标题
    const hSubMatch = trimmed.match(/^#{2,6}\s+(.+)$/);
    if (hSubMatch) {
      sections.push([`**${hSubMatch[1].trim()}**`]);
      continue;
    }

    // Markdown 水平线（--- / ***）转为新分段
    if (/^[-*_]{3,}$/.test(trimmed)) {
      sections.push([]);
      continue;
    }

    // 引用块（> xxx）转为飞书原生灰色提示文本
    const quoteMatch = trimmed.match(/^>\s*(.+)$/);
    if (quoteMatch) {
      sections[sections.length - 1].push(`<font color='grey'>${quoteMatch[1].trim()}</font>`);
      continue;
    }

    // 列表项统一为圆点前缀，避免部分客户端嵌套列表渲染错位
    const listMatch = trimmed.match(/^[-*]\s+(.+)$/);
    if (listMatch) {
      sections[sections.length - 1].push(`• ${listMatch[1].trim()}`);
      continue;
    }

    sections[sections.length - 1].push(trimmed);
  }

  const nonEmptySections = sections.filter((s) => s.length > 0);
  const elements: Array<Record<string, unknown>> = [];

  nonEmptySections.forEach((sec, idx) => {
    if (idx > 0) {
      elements.push({ tag: "hr" });
    }
    elements.push({
      tag: "markdown",
      content: sec.join("\n"),
    });
  });

  if (elements.length === 0) {
    elements.push({
      tag: "markdown",
      content: markdown.trim() || "暂无晨报内容",
    });
  }

  return {
    msg_type: "interactive",
    card: {
      config: {
        wide_screen_mode: true,
      },
      header: {
        title: {
          tag: "plain_text",
          content: title.slice(0, 60),
        },
        template: "blue",
      },
      elements,
    },
  };
}
