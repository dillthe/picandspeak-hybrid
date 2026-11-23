import { Fragment } from 'react';

function formatInlineText(text) {
  if (!text) return [];

  const parts = [];
  let lastIndex = 0;
  let keyCounter = 0;

  let i = 0;
  while (i < text.length) {
    if (text.substring(i, i + 2) === '**') {
      const endIndex = text.indexOf('**', i + 2);
      if (endIndex !== -1) {
        if (i > lastIndex) {
          const beforeText = text.substring(lastIndex, i);
          if (beforeText) parts.push(beforeText);
        }
        const boldText = text.substring(i + 2, endIndex);
        parts.push(<strong key={`bold-${keyCounter++}`}>{boldText}</strong>);
        lastIndex = endIndex + 2;
        i = endIndex + 2;
        continue;
      }
    }

    if (text[i] === '_' && (i === 0 || text[i - 1] !== '*') && (i === text.length - 1 || text[i + 1] !== '*')) {
      const endIndex = text.indexOf('_', i + 1);
      if (endIndex !== -1) {
        if (i > lastIndex) {
          const beforeText = text.substring(lastIndex, i);
          if (beforeText) parts.push(beforeText);
        }
        const italicText = text.substring(i + 1, endIndex);
        parts.push(<em key={`italic-${keyCounter++}`}>{italicText}</em>);
        lastIndex = endIndex + 1;
        i = endIndex + 1;
        continue;
      }
    }

    if (text[i] === '*' && (i === 0 || text[i - 1] !== '*') && (i === text.length - 1 || text[i + 1] !== '*')) {
      let endIndex = -1;
      for (let j = i + 1; j < text.length; j++) {
        if (text[j] === '*' && (j === text.length - 1 || text[j + 1] !== '*')) {
          endIndex = j;
          break;
        }
      }
      if (endIndex !== -1) {
        if (i > lastIndex) {
          const beforeText = text.substring(lastIndex, i);
          if (beforeText) parts.push(beforeText);
        }
        const boldText = text.substring(i + 1, endIndex);
        parts.push(<strong key={`bold-${keyCounter++}`}>{boldText}</strong>);
        lastIndex = endIndex + 1;
        i = endIndex + 1;
        continue;
      }
    }
    i++;
  }

  if (lastIndex < text.length) {
    const remainingText = text.substring(lastIndex);
    if (remainingText) parts.push(remainingText);
  }

  return parts.length > 0 ? parts : [text];
}

export function renderFormattedAiText(text, { renderOrderedItemAccessory } = {}) {
  if (!text) return '';

  const processedText = text
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  let lines = processedText.split('\n');
  const expandedLines = [];
  lines.forEach((line) => {
    const parts = line.split(/\s+(?=\d+[.)]\s)/);
    parts.forEach((part) => {
      const trimmed = part.trim();
      if (trimmed) expandedLines.push(trimmed);
    });
  });
  lines = expandedLines;

  const formattedElements = [];
  let currentList = [];
  let listType = null;
  let elementKey = 0;
  let orderedListCount = 0;

  const flushList = () => {
    if (currentList.length === 0) return;

    if (listType === 'ol') {
      orderedListCount++;
      const useNumbers = orderedListCount === 1;
      const listClass = useNumbers
        ? 'ai-response-list ai-response-ordered-list ai-response-ordered-list-numbered'
        : 'ai-response-list ai-response-ordered-list ai-response-ordered-list-lettered';

      formattedElements.push(
        <ol key={`list-${elementKey++}`} className={listClass}>
          {currentList.map((item, idx) => {
            const content = item.content !== undefined ? item.content : item;
            const marker = item.number !== undefined
              ? `${item.number}.`
              : `${String.fromCharCode(65 + idx)}.`;
            const itemNumber = Number.parseInt(item.number, 10);
            const accessory = renderOrderedItemAccessory
              ? renderOrderedItemAccessory({ item, idx, itemNumber })
              : null;

            return (
              <li key={idx} className="ai-response-list-item">
                <span className="ai-response-list-marker">{marker}</span>
                {accessory ? (
                  <span className="ai-response-list-item-content">
                    {Array.isArray(content) ? <Fragment>{content}</Fragment> : content}
                  </span>
                ) : (
                  Array.isArray(content) ? <Fragment>{content}</Fragment> : content
                )}
                {accessory}
              </li>
            );
          })}
        </ol>
      );
    } else {
      formattedElements.push(
        <ul key={`list-${elementKey++}`} className="ai-response-list ai-response-unordered-list">
          {currentList.map((item, idx) => (
            <li key={idx} className="ai-response-list-item">
              {Array.isArray(item) ? <Fragment>{item}</Fragment> : item}
            </li>
          ))}
        </ul>
      );
    }

    currentList = [];
    listType = null;
  };

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    const numberedMatch = trimmed.match(/^(\d+)[.)]\s*(.+)$/);
    const bulletMatch = trimmed.match(/^[-*]\s*(.+)$/);

    if (!trimmed) {
      let nextNonEmptyLine = null;
      for (let j = index + 1; j < lines.length; j++) {
        const nextTrimmed = lines[j].trim();
        if (nextTrimmed) {
          nextNonEmptyLine = nextTrimmed;
          break;
        }
      }

      if (nextNonEmptyLine) {
        const nextNumberedMatch = nextNonEmptyLine.match(/^(\d+)[.)]\s*(.+)$/);
        const nextBulletMatch = nextNonEmptyLine.match(/^[-*]\s*(.+)$/);
        if ((listType === 'ol' && nextNumberedMatch) || (listType === 'ul' && nextBulletMatch)) {
          return;
        }
      }

      flushList();
      formattedElements.push(<br key={`br-${elementKey++}`} />);
      return;
    }

    if (trimmed.startsWith('###')) {
      flushList();
      const headerText = trimmed.replace(/^###\s*/, '');
      formattedElements.push(
        <h3 key={`h3-${elementKey++}`} className="ai-response-h3">
          {formatInlineText(headerText)}
        </h3>
      );
      return;
    }

    if (trimmed.startsWith('##')) {
      flushList();
      const headerText = trimmed.replace(/^##\s*/, '');
      formattedElements.push(
        <h2 key={`h2-${elementKey++}`} className="ai-response-h2">
          {formatInlineText(headerText)}
        </h2>
      );
      return;
    }

    if (trimmed.startsWith('#')) {
      flushList();
      const headerText = trimmed.replace(/^#\s*/, '');
      formattedElements.push(
        <h1 key={`h1-${elementKey++}`} className="ai-response-h1">
          {formatInlineText(headerText)}
        </h1>
      );
      return;
    }

    if (numberedMatch) {
      if (listType !== 'ol') {
        flushList();
        listType = 'ol';
      }
      const rawText = numberedMatch[2].trim();
      const itemText = formatInlineText(rawText);
      currentList.push({ number: numberedMatch[1], content: itemText, rawText });
      return;
    }

    if (bulletMatch) {
      if (listType !== 'ul') {
        flushList();
        listType = 'ul';
      }
      currentList.push(formatInlineText(bulletMatch[1]));
      return;
    }

    flushList();
    formattedElements.push(
      <p key={`p-${elementKey++}`} className="ai-response-paragraph">
        {formatInlineText(trimmed)}
      </p>
    );
  });

  flushList();
  return formattedElements.length > 0 ? formattedElements : text;
}
