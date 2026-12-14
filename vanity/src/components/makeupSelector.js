import {
  makeupByCategory,
  makeupGroups,
  thumbTransform,
} from '../data/tangMakeups.js';
import { drawerHead } from './drawerParts.js';
import { el } from '../utils/dom.js';

function thumb(option, box) {
  const t = thumbTransform(option.assetPath, box);
  const wrap = el('span', {
    class: 'opt__thumb',
    style: { width: `${box.w}px`, height: `${box.h}px` },
  });
  if (!t) {
    wrap.append(el('span', { style: { display: 'block', width: '100%', height: '100%' } }));
    return wrap;
  }
  const img = el('img', {
    src: option.assetPath,
    alt: '',
    draggable: 'false',
    loading: 'eager',
    decoding: 'async',
  });
  img.style.width = `${t.meta.w}px`;
  img.style.height = `${t.meta.h}px`;
  img.style.transform = `translate(${t.tx.toFixed(2)}px, ${t.ty.toFixed(2)}px) scale(${t.k.toFixed(4)})`;
  wrap.append(img);
  return wrap;
}

const GROUP_INTRO = {
  blush: '胭脂可与白粉配合，点染眼睑、双颊等部位。唐代红妆因色泽浓淡及着色范围而各有变化。',
  lip: '唐代点唇常先以白粉遮盖原唇色，再用唇脂点画；唇形可小于原唇缘。盛唐尤重娇小的朱唇。',
  eyebrow: '眉黛可描出不同长短、粗细与弧度的眉式，唐代细眉、阔眉及多种收梢方式随时代变化。',
  eye: '古代眼妆常强调上眼睑的凤梢，也可于眼周点染红紫色妆料。',
  huadian: '花钿是眉间、前额的装饰，可点画或剪贴，纹样有几何形、花卉及禽鸟等。',
  mianye: '面靥源于对笑靥的装饰，常点于口角附近的双颊。',
  xiehong: '斜红以红色装点眼角外侧、近鬓处，弦月、卷云等纹样见于不同图像。',
  foreheadYellow: '额黄以黄色妆料装饰前额。',
  hair: '唐代髻式有反绾、盘叠、结鬟、结椎等多种结构，造型随时代与场合变化。',
  flower: '簪花是在发髻上插戴鲜花或仿生花饰，花朵与深色发髻相衬。',
  comb: '梳篦既可理发，也可插戴于髻间，露出富有纹饰的梳背。',
  buyao: '步摇以可随步履摇动的活动饰件为特色。',
  hairpin: '簪钗兼有固发和装饰作用，簪多为单股，钗多为双股。',
};

const HAIR_ACCESSORY_GROUPS = ['flower', 'comb', 'buyao', 'hairpin'];

/** 第二层：打开妆具，选择妆容 */
export function renderMakeupSelector({ tool, makeup, activeGroup, isSelected, actions, knowledgeOpen }) {
  const groupKey = activeGroup || (tool.groups || [])[0];
  const group = makeupGroups[groupKey];
  const options = makeupByCategory[groupKey] || [];
  const current = options.find((option) => isSelected(groupKey, option));

  const head = drawerHead({
    kicker: tool.name,
    onClose: actions.close,
  });

  const tabs =
    (tool.groups || []).length > 1
      ? el(
          'div',
          { class: 'subgroup-tabs', role: 'tablist' },
          tool.groups.map((key) => {
            const g = makeupGroups[key];
            const selectedCount = (makeupByCategory[key] || []).filter((o) => isSelected(key, o)).length;
            return el(
              'button',
              {
                class: `subgroup-tab${key === groupKey ? ' is-on' : ''}`,
                type: 'button',
                role: 'tab',
                'aria-selected': key === groupKey ? 'true' : 'false',
                onclick: () => actions.setActiveGroup(key),
              },
              [
                el('span', { text: g.tab }),
                selectedCount ? el('span', { class: 'subgroup-tab__count', text: '·' }) : null,
              ]
            );
          })
        )
      : null;

  const rows = options.map((option) => {
    const on = Boolean(isSelected(groupKey, option));
    // 双列图谱式排版空间有限：去掉「簪钗·」这样的分组前缀，由分类标签承担
    const label = option.name;
    return el(
      'button',
      {
        class: `opt${on ? ' is-on' : ''}`,
        type: 'button',
        role: 'option',
        'aria-selected': on ? 'true' : 'false',
        'data-makeup': option.id,
        title: option.name,
        onclick: () => actions.selectMakeup(option.id),
      },
      [
        thumb(option, group.thumb),
        el('span', { class: 'opt__name', text: label }),
        el('span', { class: 'opt__mark' }),
      ]
    );
  });

  const list = el(
    'div',
    {
      class: `opt-list${group.layout === 'grid' ? ' opt-list--grid' : ''}`,
      role: 'listbox',
      'aria-label': `${group.heading}选项`,
    },
    rows
  );

  const needsHairHint = HAIR_ACCESSORY_GROUPS.includes(groupKey) && !makeup.hair;

  const currentBlock = el(
    'div',
    { class: `selector__current${current ? '' : ' is-empty'}` },
    [
      current
        ? el('span', { class: 'selector__current-name', text: current.name })
        : el('span', { class: 'selector__current-name', text: '尚未选择' }),
      current
        ? el('span', {
            class: 'selector__current-hint',
            text: knowledgeOpen ? '介绍与史料已展开' : '介绍与史料已收起',
          })
        : el('span', { class: 'selector__current-hint', text: '择一妆容即见图文' }),
    ]
  );

  const notes = [];
  if (needsHairHint) {
    notes.push(
      el('p', {
        class: 'selector__note',
        text: '尚未绾髻：请先在「梳篦」中择一款发髻，已选发饰将在绾髻后显示。',
      })
    );
  }
  if (group.mode === 'toggle') {
    notes.push(
      el('p', {
        class: 'selector__note',
        text: '此类面饰可与花钿、面靥同时施用，再点一次即可取消。',
      })
    );
  } else if (groupKey !== 'base') {
    notes.push(
      el('p', {
        class: 'selector__note',
        text: '再点一次已选妆容即可取消，介绍与史料会随之收起。',
      })
    );
  }
  if (current?.assetNote) {
    notes.push(el('p', { class: 'selector__note', text: current.assetNote }));
  }

  const body = el('div', { class: 'drawer__body' }, [
    el('div', { class: 'drawer__scroll' }, [
      el('div', { class: 'selector__head' }, [
        el('h2', { class: 'title-md', style: { marginTop: '8px' }, text: group.heading }),
      ]),
      tabs,
      GROUP_INTRO[groupKey] ? el('p', { class: 'selector__common', text: GROUP_INTRO[groupKey] }) : null,
      list,
      ...(needsHairHint ? [notes[0]] : []),
    ]),
  ]);

  return el('div', { style: { display: 'contents' } }, [head, body]);
}
