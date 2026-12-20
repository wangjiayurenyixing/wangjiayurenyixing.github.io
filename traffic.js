// One receipt per document, not a persistent browser identifier. Reuse the same
// receipt after login so a visitor who signs in is not counted twice.
export function createCounter({ request, token, standalone }) {
  const generate = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('');
  let receipt = generate(),
    reload = ['reload', 'back_forward'].includes(performance.getEntriesByType('navigation')[0]?.type);
  let started = false,
    retry = false;
  const navigationDay = () => new Date(Date.now() + 28800000).toISOString().slice(0, 10);
  let firstDay = navigationDay();
  async function record() {
    if (document.prerendering || window.top !== window) return;
    if (started && firstDay !== navigationDay()) {
      receipt = generate();
      reload = true;
      firstDay = navigationDay();
    }
    started = true;
    const payload = { receipt, standalone, reload };
    try {
      const { res } = await request('visit', payload, token());
      if (receipt === payload.receipt) retry = !res.ok && res.status >= 500;
    } catch {
      if (receipt === payload.receipt) retry = true;
    }
  }
  window.addEventListener('online', () => {
    if (retry) void record();
  });
  document.addEventListener(
    'prerenderingchange',
    () => {
      if (!started) void record();
    },
    { once: true },
  );
  return {
    record,
    reset() {
      receipt = generate();
      reload = true;
      retry = false;
      firstDay = navigationDay();
    },
  };
}

const channels = {
  web: '浏览器',
  android: 'Android',
  windows: 'Windows',
  apple: 'Apple 客户端',
  pwa: '桌面网页 App',
};
const fmt = (n) => Number(n).toLocaleString('zh-CN');
const time = (ms) => new Date(ms + 8 * 3600000).toISOString().slice(11, 19);
const shift = (day, amount) =>
  new Date(Date.parse(day + 'T00:00:00Z') + amount * 86400000).toISOString().slice(0, 10);

export function createTrafficView({ api, esc, icon, go, main, allowed }) {
  let stamp = 0,
    timer,
    day = '',
    page = 0,
    search = '',
    today = '',
    pending = false;
  const stat = (caption, value) => `<div><small>${caption}</small><strong>${fmt(value)}</strong></div>`;
  function stop() {
    stamp++;
    clearInterval(timer);
    timer = null;
    pending = false;
    if (main.querySelector('#traffic')) main.replaceChildren();
  }
  function render(result) {
    const { library, dates, totals, bySource, counts, events, size, oldest } = result;
    const peak = Math.max(1, ...dates.map((d) => d.visits));
    const focus = dates[dates.length - 1];
    const current = result.day === result.today ? '今日' : '当日';
    const maxPage = Math.max(1, Math.ceil(counts.records / size));
    const title = totals.first ? `自 ${totals.first} 起` : '尚无访问';
    const chart = dates
      .map(
        (
          d,
        ) => `<button type="button" data-on="${d.day}" aria-label="${d.day} 访问 ${d.visits} 次，软件打开 ${d.opens} 次" aria-pressed="${d.day === result.day}">
      <span>${fmt(d.visits)}</span><i><b style="height:${(100 * d.visits) / peak}%"></b><em style="height:${(100 * d.opens) / peak}%"></em></i><small>${d.day.slice(5).replace('-', '/')}</small></button>`,
      )
      .join('');
    const sourceRows = Object.entries(channels)
      .map(([key, label]) => {
        const d = bySource.find((s) => s.source === key) || {};
        return `<tr><th scope="row">${label}</th><td>${fmt(d.dayVisits || 0)}</td><td>${fmt(d.visits || 0)}</td><td>${key === 'web' ? '—' : fmt(d.dayOpens || 0)}</td><td>${key === 'web' ? '—' : fmt(d.opens || 0)}</td></tr>`;
      })
      .join('');
    const records = events
      .map(
        (e) =>
          `<li><time>${time(e.seen)}</time><button type="button" class="log-name" data-person="${esc(e.uid)}"><strong>${esc(e.nickname)}</strong><small>ID ${esc(e.uid)}</small></button><span>${channels[e.source]}<small>${e.opened ? '启动软件' : '访问'}</small></span></li>`,
      )
      .join('');
    const details =
      result.day < oldest
        ? '<p class="traffic-empty">该日期只保留汇总数据。</p>'
        : `
      <div class="traffic-row"><small>${search ? '符合条件的' : ''}账号 ${fmt(counts.people)} 个 · ${fmt(counts.records)} 次</small>
        <form id="traffic-search"><input name="q" type="search" aria-label="按昵称或六位 ID 查找" maxlength="32" placeholder="昵称或六位 ID" value="${esc(search)}"><button class="soft">查找</button></form>
        ${search ? '<button class="link" type="button" data-task="clear">查看全部</button>' : ''}
      </div>
      ${events.length ? `<ol class="visit-log">${records}</ol>` : '<p class="traffic-empty">没有符合条件的登录账号记录</p>'}
      ${maxPage > 1 ? `<div class="traffic-row traffic-pager"><button class="soft" data-task="prev" ${page === 0 ? 'disabled' : ''}>上一页</button><small>${page + 1} / ${maxPage}</small><button class="soft" data-task="next" ${page + 1 >= maxPage ? 'disabled' : ''}>下一页</button></div>` : ''}`;
    main.querySelector('#traffic-result').innerHTML = `
      <section class="traffic-words" aria-labelledby="word-caption">
        <div><h2 id="word-caption">全站文章总字数</h2><strong id="word-count">${fmt(library.words)}</strong> 字</div>
        <div><b>当前公开 ${fmt(library.articles)} 篇正文</b><small>单篇和连载章节各计一次，不含空白字符、草稿、下架及已删除作品。此项不随所选日期变化。</small></div>
      </section>
      <div class="traffic-row traffic-calendar">
        <button class="soft" data-on="${shift(result.day, -1)}" aria-label="前一天" ${result.day === '2000-01-01' ? 'disabled' : ''}>${icon('ChevronLeft')}</button>
        <input type="date" aria-label="查看日期" value="${result.day}" min="2000-01-01" max="${result.today}">
        <button class="soft" data-on="${shift(result.day, 1)}" aria-label="后一天" ${result.day === result.today ? 'disabled' : ''}>${icon('ChevronRight')}</button>
        <button type="button" class="link" data-task="today">今天</button>
      </div>
      <div class="traffic-stats">${stat(current + '访问', focus.visits)}${stat(current + '软件打开', focus.opens)}${stat('累计访问', totals.visits)}${stat('累计软件打开', totals.opens)}</div>
      <section class="sheet"><div class="traffic-row"><h2>每日访问</h2><small>${dates[0].day} 至 ${result.day}</small></div>
        <div class="traffic-legend"><span>访问次数</span><span>其中软件打开</span></div>
        <div class="traffic-chart">${chart}</div>
        <p class="traffic-note">选择日期查看当天数据。${title}，软件启动已计入访问次数，不重复相加。</p>
      </section>
      <section class="sheet"><h2>访问来源</h2><div class="traffic-table"><table><thead><tr><th>平台</th><th>${current}访问</th><th>累计访问</th><th>${current}打开</th><th>累计打开</th></tr></thead><tbody>${sourceRows}</tbody></table></div></section>
      <section class="sheet" id="visit-details"><div class="traffic-row"><h2>访问明细</h2><small>${result.day} · 北京时间</small></div>${details}
      <p class="traffic-note">仅展示近 30 天登录账号的到访时间，点击昵称可筛选。访客只计次数；先访问后登录，明细显示登录时间。切换页面、自动同步和后台切回不重复计数。</p></section>`;
  }
  async function load(quiet = false, keepDetails = false) {
    if (!allowed() || !main.querySelector('#traffic')) return;
    const id = ++stamp;
    pending = true;
    const status = main.querySelector('#traffic-status');
    if (!quiet) status.textContent = '正在读取统计…';
    try {
      const result = await api('admin/traffic?' + new URLSearchParams({ day, page, q: search }));
      if (id !== stamp || !allowed() || !status.isConnected) return;
      if (
        quiet &&
        (document.hidden ||
          main.querySelector('input:focus') ||
          (document.querySelector('#traffic-search [name=q]')?.value ?? search) !== search)
      )
        return;
      today = result.today;
      render(result);
      status.textContent = '北京时间 · 每 30 秒刷新';
      if (keepDetails) main.querySelector('#visit-details')?.scrollIntoView({ block: 'start' });
    } catch (e) {
      if (id !== stamp || !status.isConnected) return;
      if (e.status === 403 || e.status === 401) {
        stop();
        go('me');
        return;
      }
      status.textContent = '未能刷新：' + e.message;
      if (!quiet) main.querySelector('#traffic-result').replaceChildren();
    } finally {
      if (id === stamp) pending = false;
    }
  }
  function start() {
    stop();
    day = '';
    page = 0;
    search = '';
    main.innerHTML = `<div class="admin" id="traffic"><div class="traffic-row"><a class="text" href="#/admin">${icon('ArrowLeft')} 管理后台</a><button type="button" class="soft" data-task="reload">${icon('RefreshCw', 16)}刷新</button></div>
      <div class="traffic-row traffic-heading"><h1>访问统计</h1><small id="traffic-status" role="status"></small></div><div id="traffic-result"></div></div>`;
    const view = main.querySelector('#traffic');
    view.addEventListener('submit', (e) => {
      if (e.target.id !== 'traffic-search') return;
      e.preventDefault();
      e.stopPropagation();
      search = e.target.elements.q.value.trim();
      page = 0;
      void load(false, true);
    });
    view.addEventListener('change', (e) => {
      if (e.target.type === 'date' && e.target.validity.valid && e.target.value) {
        day = e.target.value;
        page = 0;
        void load();
      }
    });
    view.addEventListener('click', (e) => {
      const control = e.target.closest('button[data-on],button[data-person],button[data-task]');
      if (!control) return;
      const { on, person, task } = control.dataset;
      if (!control.hasAttribute('data-task') && !on && !person) return;
      if (task === 'next' || task === 'prev') page = Math.max(0, page + (task === 'next' ? 1 : -1));
      else if (task !== 'reload') page = 0;
      if (on) day = on === today ? '' : on;
      if (person) search = person;
      if (task === 'today') day = '';
      if (task === 'clear') search = '';
      void load(false, !!person || ['prev', 'next', 'clear'].includes(task));
    });
    timer = setInterval(() => {
      if (!pending && !document.hidden && view.isConnected) void load(true);
    }, 30000);
    return load();
  }
  return {
    start,
    stop,
    refresh: () => {
      if (!pending && main.querySelector('#traffic')) return load(true);
    },
  };
}
