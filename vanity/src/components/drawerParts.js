import { el, closeIcon } from '../utils/dom.js';

/** 抽屉顶部：小标题 / 返回 / 关闭 */
export function drawerHead({ kicker, onBack, backLabel, onClose, closeLabel = '关闭' }) {
  const left = el('div', { class: 'drawer__head-left' }, [
    onBack
      ? el(
          'button',
          { class: 'back-link', type: 'button', 'aria-label': `返回${backLabel || '上一页'}`, onclick: onBack },
          [el('span', { class: 'arrow', text: '←' }), el('span', { text: backLabel || '返回' })]
        )
      : el('p', { class: 'drawer__kicker', text: kicker }),
  ]);

  const right = el('button', {
    class: 'icon-btn',
    type: 'button',
    'aria-label': closeLabel,
    onclick: onClose,
  });
  right.append(closeIcon());

  return el('header', { class: 'drawer__head' }, [left, right]);
}

/** 正文按换行分段，保留数据库原文的句子顺序 */
export function paragraphs(text) {
  return String(text || '')
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => el('p', { class: 'doc-para', text: line }));
}

/**
 * 史料图片：保持原始宽高比完整显示，不裁切、不拉伸。
 * 图注保留数据库中的图片名称、文献、页码与来源。
 */
export function evidenceFigure({ src, alt, title, meta = [], note, file, tag, url, linkLabel = '来源 ↗' }) {
  const frame = el('div', { class: 'evidence__frame' });
  if (src) {
    frame.append(
      el('img', {
        class: 'evidence__img',
        src,
        alt: alt || title || '史料图片',
        loading: 'lazy',
        decoding: 'async',
        draggable: 'false',
      })
    );
  } else {
    frame.append(el('span', { class: 'evidence__missing', text: '暂无图像' }));
  }

  const cap = el('figcaption', { class: 'evidence__cap' }, [
    title ? el('p', { class: 'evidence__title', text: title }) : null,
    ...meta.filter(Boolean).map((line) => el('p', { class: 'evidence__meta', text: line })),
    note ? el('p', { class: 'evidence__note', text: note }) : null,
    el('p', { class: 'evidence__foot' }, [
      tag ? el('span', { class: 'evidence__tag', text: tag }) : null,
      file ? el('span', { class: 'evidence__file', text: file }) : null,
      url
        ? el('a', {
            class: 'evidence__link',
            href: url,
            target: '_blank',
            rel: 'noreferrer',
            text: linkLabel,
          })
        : null,
    ]),
  ]);

  return el('figure', { class: 'evidence' }, [frame, cap]);
}

/** 妆具档案章节：正文 + 本章图片 + 本章参考链接 */
export function toolChapters(chapters = []) {
  if (!chapters.length) return null;
  return el(
    'div',
    { class: 'archive-chapters' },
    chapters.map((chapter) => {
      const head = el('div', { class: 'doc-block__head' }, [
        el('h4', { class: 'doc-block__title', text: chapter.title || '' }),
      ]);
      const body = el('div', { class: 'doc-block__body' }, paragraphs(chapter.content));
      const figures = (chapter.images || []).map((image) =>
        evidenceFigure({
          src: image.src,
          alt: image.name,
          title: image.name || image.artifactName || '',
          meta: [image.dynasty, image.institution].filter(Boolean),
          note: image.note,
          file: image.file,
          tag: image.license,
          url: image.url,
        })
      );
      // 图片脚注已列出逐张来源链接时不重复列出本章同一链接
      const figureUrls = new Set((chapter.images || []).map((image) => image.url).filter(Boolean));
      const linkedSources = (chapter.sources || []).filter((s) => !s.url || !figureUrls.has(s.url));
      const sources = linkedSources.length
        ? el(
            'ul',
            { class: 'doc-sources' },
            linkedSources.map((s) =>
              el('li', {}, [
                s.url
                  ? el('a', { href: s.url, target: '_blank', rel: 'noreferrer', text: s.label || s.url })
                  : el('span', { text: s.label || '' }),
              ])
            )
          )
        : null;
      return el('section', { class: 'doc-block' }, [head, body, ...figures, sources]);
    })
  );
}
