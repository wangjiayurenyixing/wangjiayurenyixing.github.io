// Serial-specific UI shares routing, dialogs and the authenticated API with the main app.
export function createSerialUI({
  api,
  user,
  pageVersion,
  esc,
  date,
  avatar,
  icon,
  button,
  show,
  ask,
  notify,
  store,
  go,
  refresh,
  covers,
  categories,
}) {
  const $ = (q) => document.querySelector(q);
  const progressKey = (id) => `read-${user()?.id || 'guest'}-${id}`;
  const url = (id) => `#/series/${id}`;
  const chapterUrl = (id) => `#/story/${id}`;
  const count = (n) => Number(n).toLocaleString('zh-CN');
  const label = (n) => `第 ${n} 章`;
  let mine = [],
    viewer = null;
  const state = (b) => (b.complete ? '已完结' : '连载中');
  const status = (b) =>
    `<span class="serial-state${b.complete ? ' finished' : ''}">${icon('BookOpen', 15)}${state(b)}</span>`;
  const follow = (b, full = false) =>
    button(
      'follow-book',
      full ? (b.saved ? '已追书' : '追书') : '',
      'Bookmark',
      `follow-book ${full ? 'soft' : 'square'} ${b.saved ? 'subscribed' : ''}`,
      `data-id="${b.id}" aria-pressed="${!!b.saved}" aria-label="${b.saved ? '取消追书' : '追书'}" title="${b.saved ? '取消追书' : '追书'}"`,
    );

  function bookCard(b) {
    const link = url(b.id);
    const latest = `${label(b.latestNumber)} · ${b.latestTitle}`;
    return `<article class="book-stack" data-key="${b.id}">
   <div class="card book-face">
    <a href="${link}" class="book-open" aria-label="打开《${esc(b.title)}》章节目录">
     <div class="pic"><img src="images/${b.cover}.webp" alt="">${status(b)}<span class="stack-count">${icon('Library', 16)}${b.chapters} 章</span></div>
     <div class="cardbody">
      <h3 title="${esc(b.title)}">${esc(b.title)}</h3>
      <div class="stack-subline"><span>${b.pinned ? '置顶 · ' : ''}${esc(b.category)}</span><span>${count(b.length)} 字</span><span class="stack-open">目录 ${icon('ChevronRight', 14)}</span></div>
      <div class="latest" title="${esc(latest)}">${esc(latest)}</div>
      <div class="byline">${avatar(b)}<span class="author">${esc(b.nickname)}</span><time>${date(b.published)}</time><div class="stats"><span>${icon('Heart', 16)}${b.likes}</span><span>${icon('MessageCircle', 16)}${b.comments}</span></div></div>
     </div>
    </a>${follow(b)}
   </div>
  </article>`;
  }
  function chapterTag(s, link = true) {
    if (!s.seriesId) return '';
    const tag = link ? 'a' : 'span';
    return `<${tag} class="chapter-label" ${link ? `href="${url(s.seriesId)}"` : ''}>${icon('BookOpenText', 16)}<span>${esc(s.seriesTitle)}</span><b>${label(s.chapter)}</b></${tag}>`;
  }
  function chapterNav(s) {
    if (!s.seriesId) return '';
    store.set(progressKey(s.seriesId), s.id);
    const back = s.prev
      ? `<a href="${chapterUrl(s.prev.id)}" title="${esc(s.prev.title)}">${icon('ChevronLeft', 17)}上一章</a>`
      : '<span>已是首章</span>';
    const next = s.next
      ? `<a href="${chapterUrl(s.next.id)}" title="${esc(s.next.title)}">下一章${icon('ChevronRight', 17)}</a>`
      : `<span>${s.complete ? '全书完' : '已是最新'}</span>`;
    return `<div class="chapter-nav" role="navigation" aria-label="章节导航">${back}<a class="to-index" href="${url(s.seriesId)}">${icon('AlignLeft', 16)}目录</a>${next}</div>`;
  }
  async function directory(id, seq, active = () => true) {
    const result = await api('series?id=' + encodeURIComponent(id));
    if (seq !== pageVersion() || !active()) return;
    viewer = result;
    const { book: b, chapters } = result,
      owner = b.uid === user()?.id;
    const recent = chapters.find((c) => c.id === (result.recentId || store.get(progressKey(id))));
    const target = recent || chapters[0];
    const length = chapters.reduce((sum, c) => sum + c.length, 0);
    const update = chapters.reduce((time, c) => Math.max(time, c.published), 0);
    const entry = target
      ? `<a class="primary" href="${chapterUrl(target.id)}">${icon('BookOpen', 17)}${recent ? '继续阅读' : '开始阅读'}</a>`
      : '';
    document.title = b.title + ' · 章节目录 · 67书院';
    $('#main').innerHTML = `<section class="book-page">
   <div class="row readtools">${button('back', '返回', 'ArrowLeft', 'text')}${button('copy', '分享', 'Share2', 'text')}</div>
   <div class="sheet book-header">
    <div class="book-jacket"><img src="images/${b.cover}.webp" alt="">${status(b)}</div>
    <div class="book-copy">
     <div class="book-facts"><span>${esc(b.category)}</span><span>共 ${chapters.length} 章</span><span>${count(length)} 字</span></div>
     <h1>${esc(b.title)}</h1>
     <div class="book-author">${avatar(b)}<strong>${esc(b.nickname)}</strong>${update ? `<small>${date(update)} 更新</small>` : ''}</div>
     ${b.intro ? `<p class="book-intro">${esc(b.intro)}</p>` : ''}
     <div class="book-actions">${entry}${chapters.length ? follow(b, true) : ''}${owner && !b.complete ? continueBtn(id) : ''}${owner ? button('book-edit', '编辑连载', 'Settings', 'text', `data-id="${id}"`) : ''}</div>
    </div>
   </div>
   <section class="sheet contents"><div class="row"><h2>章节目录</h2><small>${recent ? '上次读到 ' + label(recent.chapter) : '按章号排列'}</small></div>
   ${chapters.length ? `<ol>${chapters.map((c) => `<li><a class="toc-row ${recent === c ? 'last-read' : ''}" href="${chapterUrl(c.id)}"><span class="toc-num">${label(c.chapter)}</span><strong>${esc(c.title)}</strong><small>${count(c.length)} 字</small>${icon('ChevronRight', 17)}</a></li>`).join('')}</ol>` : '<p class="wait">还没有公开章节。第一章发布后，读者就能看到这部小说。</p>'}
   </section>
  </section>`;
  }
  const continueBtn = (id) =>
    `<a class="soft continue-book" href="#/write/new/${id}">${icon('PenLine', 16)}写下一章</a>`;
  async function listMine() {
    const v = await api('my-series');
    return v.items;
  }
  async function manager(seq, active = () => true) {
    const books = await listMine();
    if (seq !== pageVersion() || !active()) return;
    mine = books;
    const target = $('#my-books');
    if (!target) return;
    target.innerHTML = `<div class="row tools"><h2>我的连载 <span class="total">${books.length} 部</span></h2>${button('book-new', '新建连载', 'Plus', 'primary')}</div>
   ${
     books.length
       ? `<div class="manage-books">${books
           .map(
             (
               b,
             ) => `<article class="manage-book"><a href="${url(b.id)}" class="manage-cover"><img loading="lazy" src="images/${b.cover}.webp" alt="${esc(b.title)}"></a>
     <div><div class="book-facts"><span>${state(b)}</span><span>${b.chapters} 章公开</span>${b.drafts ? `<a href="#/me/draft">${b.drafts} 篇草稿</a>` : ''}${b.hiddenCount ? `<span>${b.hiddenCount} 章已下架</span>` : ''}</div>
     <h3><a href="${url(b.id)}">${esc(b.title)}</a></h3><div class="book-actions">
     ${b.complete ? '' : continueBtn(b.id)}<a class="text" href="${url(b.id)}">${icon('AlignLeft', 16)}目录</a>
     ${button('book-edit', '编辑连载', 'Pencil', 'text', `data-id="${b.id}"`)}${b.chapters + b.hiddenCount + b.drafts === 0 ? button('book-remove', '删除空连载', '', 'text danger', `data-id="${b.id}"`) : ''}
     </div></div></article>`,
           )
           .join('')}</div>`
       : '<div class="empty">' +
         icon('Library', 30) +
         '<h3>还没有连载</h3><p>创建一本书，或从「已发布」编辑旧作，将它收进连载。</p></div>'
   }`;
  }
  function bookForm(id) {
    const existing = id
      ? viewer?.book.id === id && location.hash.startsWith('#/series/')
        ? viewer.book
        : mine.find((b) => b.id === id)
      : null;
    if (id && !existing) throw Error('请刷新后再编辑连载');
    const editor = $('#editor');
    const b = existing || {
      cover: Number(editor?.elements.cover?.value || 3),
      category: editor?.elements.category?.value || '日常',
    };
    show(
      id ? '编辑连载' : '新建连载',
      `<form id="book-form" data-id="${id || ''}" data-version="${b.updated || 0}">
     <label class="field">连载书名<input maxlength="50" required name="title" value="${esc(b.title)}" placeholder="整部小说的名字，不用写章号"></label>
     <label class="field">简介（可选）<textarea rows="3" name="intro" maxlength="240" placeholder="给读者介绍一下这个故事">${esc(b.intro)}</textarea></label>
     <label class="field">连载分类<select name="category">${categories.map((k) => `<option ${k === b.category ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
     <details><summary><img class="book-mini" src="images/${b.cover}.webp" alt="">选择连载封面 ${icon('ChevronDown', 16)}</summary>
     <div class="covers">${covers.map((c, i) => `<label><input type="radio" name="bookCover" value="${c}" aria-label="连载封面 ${i + 1}" ${c === b.cover ? 'checked' : ''}><img src="images/${c}.webp" alt=""></label>`).join('')}</div></details>
     ${id ? `<label class="finish-book"><input type="checkbox" name="complete" ${b.complete ? 'checked' : ''}>标记为已完结</label><small>完结后不再接收新章节，取消勾选即可继续连载。</small>` : '<p class="book-help">连载在第一章发布后才会显示在首页。</p>'}
     <div class="end">${button('close', '取消', '', 'soft')}<button class="primary">${id ? '保存修改' : editor ? '创建并选中' : '创建连载'}</button></div></form>`,
      'serial-dialog',
    );
  }
  async function saveBook(f, d) {
    const wasEditing = !!$('#editor'),
      id = f.dataset.id;
    const response = await api('series', {
      id: id || null,
      title: d.title,
      intro: d.intro,
      category: d.category,
      cover: Number(d.bookCover),
      complete: d.complete === 'on',
      version: Number(f.dataset.version),
    });
    if (!f.isConnected || !$('#modal').open) return;
    $('#modal').close();
    if (wasEditing && $('#editor')) {
      const book = {
        id: response.id,
        title: d.title.trim(),
        cover: Number(d.bookCover),
        category: d.category,
        nextNumber: 1,
        complete: 0,
      };
      mine.unshift(book);
      const select = $('#editor [name=seriesId]');
      select.add(new Option(book.title, book.id));
      select.value = book.id;
      select.dispatchEvent(new Event('change', { bubbles: true }));
      $('#editor [name=title]').focus();
    } else {
      await refresh();
    }
    notify(id ? '连载信息已更新' : wasEditing ? '已选中新连载' : '连载已创建');
  }
  function controls(books, v, edited) {
    mine = books;
    const selected = v.seriesId || '';
    const exists = mine.find((b) => b.id === selected);
    const available = (b) => !b.complete || b.id === edited?.seriesId;
    const chapter = v.chapter ?? exists?.nextNumber ?? 1;
    return `<div class="serial-picker">
    <label class="pick-series"><span>${icon('Library', 17)}所属连载</span><select name="seriesId" aria-label="所属连载">
     <option value="">不加入连载（独立作品）</option>
     ${selected && !exists ? '<option value="missing" selected>原连载已不存在，请重新选择</option>' : ''}
     ${mine.map((b) => `<option value="${b.id}" ${selected === b.id ? 'selected' : ''} ${available(b) ? '' : 'disabled'}>${esc(b.title)}${b.complete ? ' · 已完结' : ''}</option>`).join('')}
    </select></label>
    ${button('book-new', '新建连载', 'Plus', 'soft')}
    <label class="chapter-number" ${selected ? '' : 'hidden'}><span>章号</span><input name="chapter" type="number" inputmode="numeric" min="1" max="99999" step="1" value="${esc(chapter)}" ${selected ? 'required' : 'disabled'}></label>
    <small class="number-hint" ${selected ? '' : 'hidden'}>自动推荐下一个章号，可修改。草稿也会保留章号。</small>
   </div>`;
  }
  function selection(edited, reset) {
    const form = $('#editor');
    if (!form) return;
    const select = form.elements.seriesId,
      num = form.elements.chapter;
    const b = mine.find((item) => item.id === select.value);
    const active = !!b;
    num.disabled = !active;
    num.required = active;
    $('.chapter-number').hidden = !active;
    $('.number-hint').hidden = !active;
    if (reset && active) {
      num.value = b.id === edited?.seriesId ? edited.chapter : b.nextNumber;
      if (!edited && !form.elements.title.value && !form.elements.body.value) {
        form.elements.category.value = b.category;
        form.elements.cover.value = String(b.cover);
        $('#mini').src = `images/${b.cover}.webp`;
      }
    }
    select.setCustomValidity(
      select.value && !active
        ? '请选择有效的连载或独立作品'
        : b?.complete && edited?.seriesId !== b.id
          ? '这部小说已完结，请选择其他连载或独立作品'
          : '',
    );
    form.elements.title.placeholder = active ? '章节标题，不用重复写章号' : '为故事起个名字';
    form.elements.title.setAttribute('aria-label', active ? '章节标题' : '作品标题');
    const submit = form.querySelector('.publish .primary');
    submit.textContent = edited?.visibility === 'public' ? '保存修改' : active ? '发布章节' : '发布作品';
  }
  async function toggleFollow(el) {
    const id = el.dataset.id,
      on = el.getAttribute('aria-pressed') !== 'true';
    const result = await api('series-save', { id, on });
    if (!el.isConnected) return;
    if (!result.saved && location.hash === '#/shelf/following') {
      await refresh();
    } else el.outerHTML = follow({ id, saved: result.saved }, !!el.closest('.book-page'));
    notify(result.saved ? '已加入「书架 · 追书」' : '已取消追书');
  }
  function confirmRemove(id) {
    ask(
      '删除空连载',
      '只能删除没有任何章节或草稿的连载。',
      async () => {
        await api('series-remove', { id });
        await refresh();
        notify('已删除空连载');
      },
      '确认删除',
    );
  }
  return {
    bookCard,
    chapterTag,
    chapterNav,
    directory,
    manager,
    bookForm,
    saveBook,
    listMine,
    controls,
    selection,
    toggleFollow,
    confirmRemove,
  };
}
