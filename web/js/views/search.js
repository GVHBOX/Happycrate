(function(){
  var HC = window.HC || (window.HC = {});
  HC.views = HC.views || {};

  var SORTS = {size:"体积", added:"时间", seeders:"做种"};

  var ICONS = {
    search: '<svg width="14" height="14" viewBox="-1 -1 16 16" fill="none">' +
      '<circle cx="6" cy="6" r="4.6" stroke="currentColor" stroke-width="1.4"/>' +
      '<path d="M9.6 9.6L12.6 12.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>',
    gear: '<svg width="15" height="15" viewBox="-1 -1 16 16" fill="none">' +
      '<path d="M8.37 12.94L5.63 12.94L5.44 11.06A4.35 4.35 0 0 1 4.26 10.38L2.54 11.16L1.17 8.78L2.7 7.68A4.35 4.35 0 0 1 2.7 6.32L1.17 5.22L2.54 2.84L4.26 3.62A4.35 4.35 0 0 1 5.44 2.94L5.63 1.06L8.37 1.06L8.56 2.94A4.35 4.35 0 0 1 9.74 3.62L11.46 2.84L12.83 5.22L11.3 6.32A4.35 4.35 0 0 1 11.3 7.68L12.83 8.78L11.46 11.16L9.74 10.38A4.35 4.35 0 0 1 8.56 11.06Z" ' +
      'stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>' +
      '<circle cx="7" cy="7" r="1.9" stroke="currentColor" stroke-width="1.3"/></svg>',
    check: '<svg width="10" height="10" viewBox="-1 -1 16 16" fill="none">' +
      '<path d="M2.8 7.4L5.6 10.2L11.2 4.2" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round"/></svg>',
    minus: '<svg width="10" height="10" viewBox="0 0 16 16" fill="none">' +
      '<path d="M3 8h10" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
    clear: '<svg width="10" height="10" viewBox="0 0 16 16" fill="none">' +
      '<path d="M3.5 3.5L12.5 12.5M12.5 3.5L3.5 12.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    copy: '<svg width="14" height="14" viewBox="-1 -1 16 16" fill="none">' +
      '<rect x="4.6" y="4.6" width="7" height="7" rx="1.4" stroke="currentColor" stroke-width="1.3"/>' +
      '<path d="M9.4 2.6H3.4A1.4 1.4 0 0 0 2 4v6" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    dl: '<svg width="14" height="14" viewBox="-1 -1 16 16" fill="none">' +
      '<path d="M7 2.4v6.4M4.4 6.4L7 9l2.6-2.6" stroke="currentColor" stroke-width="1.3" ' +
      'stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M2.6 11.4h8.8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    arw: '<svg class="arw" width="9" height="9" viewBox="-3 -3 16 16" fill="none">' +
      '<path d="M5 8V2M2.4 4.6L5 2l2.6 2.6" stroke="currentColor" stroke-width="1.4" ' +
      'stroke-linecap="round" stroke-linejoin="round"/></svg>',
    sun: '<svg width="15" height="15" viewBox="-1 -1 16 16" fill="none">' +
      '<circle cx="7" cy="7" r="3" stroke="currentColor" stroke-width="1.3"/>' +
      '<path d="M7 1v1.6M7 10.8v1.6M1 7h1.6M10.8 7h1.6M2.8 2.8l1.1 1.1M10.1 10.1l1.1 1.1M2.8 11.2l1.1-1.1M10.1 3.9l1.1-1.1" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    moon: '<svg width="15" height="15" viewBox="-1 -1 16 16" fill="none">' +
      '<path d="M12.3 9.4A5.5 5.5 0 0 1 4.6 1.7 6 6 0 1 0 12.3 9.4Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>'
  };

  var st = {
    items: [], sel: {}, anchor: "",
    rev: 0,
    pendingBumped: {}, pendingFresh: 0, pendingArrived: [],
    field: "added", desc: true,
    busy: false, settled: false, searched: false, hero: true,
    token: 0, done: 0, total: 0, startSeq: 0,
    errors: {}, names: {},
    rawTotal: 0, dupCount: 0, dupKept: false,
    enabledCount: 0, totalSources: 0,
    netState: null, speed: 0, failed: 0,
    lines: [],
    srcList: [], strip: {}, cursor: -1,
    query: "", qtokens: [], qphrase: "", hlRe: null, parsed: null,
    open: {}, userShut: {},
    filesCache: {}, filesLoading: {}, filesErr: {}, autoBudget: 0, autoTried: {},
    selbarOn: false, progStyle: "segment", progLineOn: true,
    filterSource: "",
    textModeHash: "",
    segOrder: [], t0: 0, deadline: 3000,
    renderedCount: 0
  };

  var CHUNK_SIZE = 100;

  var GO_BTN_INNER = '<span class="gico">' + ICONS.search + '</span>' +
    '<span class="gtx">搜索</span>';
  var CHEV = '<svg class="chev" viewBox="0 0 16 16" fill="none"><path d="M6.2 4l4 4-4 4" ' +
    'stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var root, rowsEl, tipEl, ckAllEl, inp, goBtn, headEl, progEl, stripEl, selbarEl;
  var crewRes, rsCount, rsSrcs, rsRailBox, rsRail, drwWrap, drw, dwName, dwVal;
  var crewNet, ntExit, ntSpeed;
  var speedTimer = 0;
  var railT1 = null;
  var railT2 = null;
  var nohashSeq = 0;
  var hashIdx = {};
  var selSig = "";
  var sortStamp = 0;
  var SORT_THROTTLE_MS = 500;
  var esc = HC.esc;
  var rank = HC.searchRank;
  var prog = HC.createSearchProgress(st);
  var mq = HC.createMarquee({
    st: st,
    getVisible: visible,
    syncSelbar: syncSelbar,
    updateSelUI: updateSelUI
  });
  var filesMod = HC.createSearchFiles({
    st: st,
    itemByHash: itemByHash,
    getVisible: visible
  });

  var visCache = { key: null, list: null };

  function visible(){
    var mqList = mq.visList();
    if (mqList) return mqList;
    var key = st.rev + "|" + st.field + "|" + (st.desc ? 1 : 0) +
      "|" + (st.busy ? 1 : 0) + (st.settled ? 1 : 0) + "|" + st.qphrase +
      "|" + (st.filterSource || "") + "|" + st.items.length;
    if (visCache.key !== key){
      visCache.key = key;
      visCache.list = rank.computeVisible(st);
    }
    return visCache.list;
  }

  function selList(){
    return visible().filter(function(it){ return st.sel[it.hash]; });
  }

  function selCount(){
    var n = 0;
    for (var h in st.sel) if (st.sel[h]) n++;
    return n;
  }

  function badgeHtml(){
    var n = selCount(), total = st.items.length;
    var merged = st.rawTotal && st.dupCount
      ? ' <span class="dedup">· 去重 <b>' + st.dupCount + '</b></span>'
      : (st.dupKept ? "（重复已保留）" : "");
    var lax = st.relaxed ? " · 已放宽：去掉 " + esc(st.relaxed) : "";
    var flt = st.filterSource ? " · " + esc(st.names[st.filterSource] || st.filterSource) + " " + visible().length + " 条" : "";
    return n ? '已选中 <b>' + n + '</b> 条 / 共 ' + total + ' 条' + merged + lax + flt
             : '共 ' + total + ' 条' + merged + lax + flt;
  }

  var popT = null;

  function paintBadge(still){
    var t = badgeHtml();
    if (rsCount.innerHTML === t) return;
    rsCount.innerHTML = t;
    if (still) return;
    rsCount.classList.remove("pop");
    void rsCount.offsetWidth;
    rsCount.classList.add("pop");
    clearTimeout(popT);
    popT = setTimeout(function(){ rsCount.classList.remove("pop"); }, 300);
  }

  function flash(text, kind){
    HC.motion.toast(text, kind);
  }

  function rateText(bps){
    var k = bps / 1024;
    if (k < 1) return "↓ 0 KB/s";
    if (k < 1024) return "↓ " + Math.round(k) + " KB/s";
    return "↓ " + (k / 1024).toFixed(2) + " MB/s";
  }

  function paintSrcWarn(){
    if (crewNet.classList.contains("err")){
      crewRes.classList.remove("warn");
      return;
    }
    crewRes.classList.toggle("warn",
      st.failed > 0 || (st.searched && !st.busy && !st.items.length));
  }

  function paintSrcs(){
    var done = st.busy || st.searched ? st.done : st.enabledCount;
    rsSrcs.innerHTML = esc(done + "/" + st.totalSources + " 源") + CHEV;
    if (st.busy && st.totalSources){
      rsRailBox.classList.add("on");
      rsRail.style.width = Math.min(100, done / st.totalSources * 100) + "%";
    }
    paintSrcWarn();
  }

  function resetRail(){
    clearTimeout(railT1);
    clearTimeout(railT2);
    rsRailBox.classList.remove("on");
    rsRail.style.transition = "none";
    rsRail.style.width = "0%";
    void rsRail.offsetWidth;
    rsRail.style.transition = "";
  }

  function finishRail(){
    rsRail.style.width = "100%";
    clearTimeout(railT1);
    clearTimeout(railT2);
    railT1 = setTimeout(function(){
      rsRailBox.classList.remove("on");
      railT2 = setTimeout(resetRail, 300);
    }, 700);
  }

  function drawerShow(name, value, bad){
    dwName.textContent = name;
    dwVal.textContent = value;
    drw.classList.toggle("bad", !!bad);
    drwWrap.classList.add("on");
  }

  function drawerHide(){
    drwWrap.classList.remove("on");
    drw.classList.remove("bad");
  }

  function paintNetCrew(){
    var ns = st.netState || (HC.netState ? HC.netState(null) : null);
    var dot = ns ? ns.dot : "busy";
    var label = dot === "ok" ? (ns.title || "网络")
      : dot === "busy" ? "检测中" : (ns.note || "网络不可用");
    crewNet.className = "crew net " + dot + (st.speed >= 1024 ? " live" : "");
    ntExit.innerHTML = '<span class="ndot"></span><span class="tx">' +
      esc(label) + '</span>' + CHEV;
    crewNet.title = ns ? [ns.title, ns.addr, ns.note].filter(Boolean).join(" · ") : "";
    ntSpeed.hidden = dot === "busy";
    ntSpeed.textContent = rateText(st.speed);
    paintSrcWarn();
  }

  function refreshSources(){
    HC.api.listSources().then(function(list){
      st.names = {};
      st.enabledCount = 0;
      (list || []).forEach(function(s){
        st.names[s.key] = s.label;
        if (s.enabled) st.enabledCount++;
      });
      st.totalSources = (list || []).length;
      st.srcList = (list || []).filter(function(s){ return s.enabled; })
        .map(function(s){ return {key:s.key, label:s.label}; });
      var srcs = root ? root.querySelector("#heroSrcs") : null;
      if (srcs){
        srcs.innerHTML = (list || []).map(function(s){
          var hst = HC.stateOf(s);
          var dot = (hst === "err" || hst === "warn" || hst === "empty") ? " " + hst : "";
          return '<button class="srcdot' + dot +
            (s.enabled ? "" : " off") + '" data-key="' + esc(s.key) + '">' +
            '<span class="sdot"></span>' + esc(s.label) + '</button>';
        }).join("");
      }
      paintSrcs();
      prog.build();
      if (st.searched || st.busy){
        renderRows();
        updateSelUI(true);
        prog.paintStrip();
        paintBadge(true);
        paintCursor();
        prog.restore();
        if (st.busy){
          goBtn.textContent = "停止";
          goBtn.classList.add("stop");
          paintSrcs();
        }
      }
    }).catch(function(err){ console.warn("listSources failed", err); });
  }

  function tickSpeed(){
    if (!crewNet) return;
    if (!root || !root.isConnected){
      clearInterval(speedTimer);
      speedTimer = 0;
      return;
    }
    if (document.hidden || typeof HC.api.netThroughput !== "function") return;
    if (!st.busy){
      if (st.speed !== 0){ st.speed = 0; paintNetCrew(); }
      return;
    }
    HC.api.netThroughput().then(function(d){
      st.speed = (d && d.down) || 0;
      paintNetCrew();
    }).catch(function(){});
  }

  function checkNetwork(force){
    if (typeof HC.api.proxyStatus !== "function"){
      if (crewNet) crewNet.hidden = true;
      return;
    }
    HC.api.proxyStatus(force).then(function(d){
      if (HC.setNetStatus) HC.setNetStatus(d);
      st.netState = HC.netState ? HC.netState(d) : null;
      if (crewNet) crewNet.hidden = false;
      paintNetCrew();
    }).catch(function(){
      st.netState = null;
      if (crewNet) crewNet.hidden = true;
    });
  }

  function renderTip(){
    if (!st.lines.length){
      tipEl.classList.remove("show");
      return;
    }
    tipEl.innerHTML = st.lines.map(function(l){
      return '<div' + (l.bad ? ' class="bad"' : '') + '>' + esc(l.text) + '</div>';
    }).join("");
  }

  var FCHEV = '<svg width="10" height="10" viewBox="-3 -3 16 16"><path d="M2 3.5 L5 6.5 L8 3.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function itemByHash(h){
    var i = hashIdx[h];
    return i === undefined ? null : st.items[i];
  }

  function indexOfHash(h){
    var i = hashIdx[h];
    return i === undefined ? -1 : i;
  }

  function rowHtml(it, i, animate){
    var isCopied = !!(HC.copied && HC.copied.has(it));
    var cls = "srow" + (i % 2 ? " alt" : "") + (st.sel[it.hash] ? " sel" : "") +
      (i === st.cursor ? " cursor" : "") + (isCopied ? " copied" : "");
    var anim = animate
      ? ' style="animation:rowIn .3s var(--land) both ' + Math.min(i, 10) * 28 + 'ms"'
      : "";
    var src = (it.sources || []).map(function(k){
      return st.names[k] || k;
    }).join(" · ");
    var title = rank.hlTitle(it.title, st.hlRe);
    var chev = (it.files && it.files.length) || (it.fetch && it.fetch.url)
      ? '<button class="fchev" tabindex="-1" data-hash="' + esc(it.hash) + '" title="文件">' + FCHEV + '</button>'
      : "";
    return '<div class="' + cls + '" id="hc-row-' + i + '" data-hash="' + esc(it.hash) + '"' + anim +
      ' role="row" aria-selected="' + (st.sel[it.hash] ? "true" : "false") + '">' +
      '<span class="c-idx" role="gridcell"' + (isCopied ? ' title="已复制"' : '') + '>' +
        '<span class="idx-num">' + rank.pad(i) + '</span>' +
        '<span class="idx-chk" aria-hidden="true">' + ICONS.check + '</span>' +
      '</span>' +
      '<span class="c-size" role="gridcell">' + esc(it.sizeText) + '</span>' +
      '<span class="c-time" role="gridcell">' + esc(it.addedText) + '</span>' +
      '<span class="c-seed ' + rank.tier(it.seeders) + '" role="gridcell">' + rank.fmtCount(it.seeders) + '</span>' +
      '<span class="c-title" role="gridcell" title="' + esc(it.title) + '">' +
        '<span class="tt">' + title + '</span>' +
        '<span class="cp-pill">已复制</span>' + chev +
      '</span>' +
      '<span class="c-src" role="gridcell" title="' + esc(src) + '">' + esc(src) + '</span></div>';
  }

  function skelHtml(){
    var left = st.srcList.length - (st.done || 0);
    var n = left > 0 ? Math.max(3, Math.min(8, left)) : 6;
    var sk = '<div class="skel" role="presentation"><div class="col"><i></i><i></i></div></div>';
    var out = "";
    for (var i = 0; i < n; i++) out += sk;
    return out;
  }

  var EMPTY_IC = '<svg viewBox="0 0 34 34" fill="none">' +
    '<circle cx="15" cy="15" r="9" stroke="currentColor" stroke-width="2"/>' +
    '<path d="M22 22l6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M11 15h8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  function renderRows(){
    exitTextMode();
    var list = visible();
    if (!list.length){
      st.renderedCount = 0;
      if (st.busy && !st.settled){
        rowsEl.innerHTML = skelHtml();
      } else {
        rowsEl.innerHTML = '<div class="empty" role="presentation">' + EMPTY_IC +
          (st.searched ? "没有搜到相关结果" : "输入关键词开始搜索") +
          '</div>';
      }
      return;
    }
    st.renderedCount = Math.min(list.length, CHUNK_SIZE);
    var renderList = list.slice(0, st.renderedCount);
    rowsEl.innerHTML = renderList.map(function(it, i){
      return rowHtml(it, i, false);
    }).join("") + (st.busy && !st.settled ? skelHtml() : "");
    paintCursor();
    filesMod.renderPanels();
  }

  function appendRows(count){
    rowsEl.querySelectorAll(".empty, .skel").forEach(function(n){ n.remove(); });
    var list = visible();
    if (st.renderedCount >= CHUNK_SIZE && list.length > CHUNK_SIZE){
      if (st.busy && !st.settled){
        var tmp = document.createElement("div");
        tmp.innerHTML = skelHtml();
        while (tmp.firstChild) rowsEl.appendChild(tmp.firstChild);
      }
      return;
    }
    var oldRendered = st.renderedCount || 0;
    var nextRendered = Math.min(list.length, CHUNK_SIZE);
    if (nextRendered <= oldRendered) return;
    st.renderedCount = nextRendered;
    var anim = (nextRendered - oldRendered) <= 40;
    var frag = document.createElement("div");
    frag.innerHTML = list.slice(oldRendered, nextRendered).map(function(it, i){
      return rowHtml(it, oldRendered + i, anim);
    }).join("");
    if (st.busy && !st.settled){
      var tmp = document.createElement("div");
      tmp.innerHTML = skelHtml();
      while (tmp.firstChild) frag.appendChild(tmp.firstChild);
    }
    while (frag.firstChild) rowsEl.appendChild(frag.firstChild);
    paintCursor();
  }

  function checkMoreRows(){
    if (!rowsEl || !rowsEl.isConnected) return;
    var list = visible();
    if (st.renderedCount >= list.length) return;
    var distance = rowsEl.scrollHeight - (rowsEl.scrollTop + rowsEl.clientHeight);
    if (distance < 400){
      var from = st.renderedCount;
      var to = Math.min(list.length, from + CHUNK_SIZE);
      st.renderedCount = to;
      var box = document.createElement("div");
      box.innerHTML = list.slice(from, to).map(function(it, i){
        return rowHtml(it, from + i, false);
      }).join("");
      while (box.firstChild) rowsEl.appendChild(box.firstChild);
      rowsEl.setAttribute("aria-rowcount", String(to));
      filesMod.renderPanels();
      mq.refresh();
    }
  }

  function renumber(){
    [].slice.call(rowsEl.querySelectorAll(".srow")).forEach(function(row, i){
      row.classList.toggle("alt", i % 2 === 1);
      var idx = row.querySelector(".c-idx .idx-num");
      if (idx) idx.textContent = rank.pad(i);
    });
  }

  function syncCopiedRows(){
    if (!rowsEl || !rowsEl.isConnected || !HC.copied) return;
    [].slice.call(rowsEl.querySelectorAll(".srow")).forEach(function(row){
      var it = itemByHash(row.dataset.hash);
      var on = !!(it && HC.copied.has(it));
      row.classList.toggle("copied", on);
      var idx = row.querySelector(".c-idx");
      if (idx){
        if (on) idx.title = "已复制";
        else idx.removeAttribute("title");
      }
    });
  }

  function refreshRows(bumped){
    if (!rowsEl || !rowsEl.isConnected) return;
    var list = visible();
    var posOf = {};
    list.forEach(function(it, i){ posOf[it.hash] = i; });
    [].slice.call(rowsEl.querySelectorAll(".srow")).forEach(function(row){
      var pos = posOf[row.dataset.hash];
      if (!bumped[row.dataset.hash] || pos === undefined || !row.parentNode) return;
      var box = document.createElement("div");
      box.innerHTML = rowHtml(list[pos], pos, false);
      var made = box.firstChild;
      if (made) row.parentNode.replaceChild(made, row);
    });
    renumber();
    updateSelUI();
    filesMod.renderPanels();
    paintCursor();
  }

  function syncSelbar(still){
    var list = visible();
    var n = selCount();
    var all = n > 0 && n === list.length;
    var some = n > 0 && !all;
    ckAllEl.classList.toggle("on", all || some);
    ckAllEl.classList.toggle("part", some);
    ckAllEl.innerHTML = all ? ICONS.check : (some ? ICONS.minus : "");
    paintBadge(still);
    if (selbarEl){
      selbarEl.querySelector("#selN").textContent = n;
      var dlBtn = selbarEl.querySelector('[data-s="dl"]');
      if (dlBtn) dlBtn.textContent = "投递 " + dlLabel();
      selbarEl.classList.toggle("show", st.selbarOn && n > 0);
    }
  }

  function selSignature(){
    var keys = Object.keys(st.sel);
    var len = keys.length;
    if (!len) return "0";
    var a = 0, b = 0;
    for (var i = 0; i < len; i++){
      var k = keys[i];
      var code = k.charCodeAt(0) + (k.charCodeAt(k.length - 1) << 7);
      a = (a + code) | 0;
      b ^= (code + i);
    }
    return len + ":" + a + ":" + b;
  }

  function updateSelUI(still){
    var sig = selSignature();
    [].slice.call(rowsEl.querySelectorAll(".srow")).forEach(function(row){
      var on = !!st.sel[row.dataset.hash];
      row.classList.toggle("sel", on);
      row.setAttribute("aria-selected", on ? "true" : "false");
    });
    syncSelbar(still);
    if (sig !== selSig){
      selSig = sig;
      HC.sfx.play("select");
    }
  }

  function paintCursor(){
    if (!rowsEl) return;
    var prev = rowsEl.querySelector(".srow.cursor");
    var cur = st.cursor >= 0 ? document.getElementById("hc-row-" + st.cursor) : null;
    if (prev === cur){
      if (cur) rowsEl.setAttribute("aria-activedescendant", cur.id);
      return;
    }
    if (prev) prev.classList.remove("cursor");
    if (cur){
      cur.classList.add("cursor");
      rowsEl.setAttribute("aria-activedescendant", cur.id);
      cur.scrollIntoView({block:"nearest"});
    } else {
      rowsEl.removeAttribute("aria-activedescendant");
    }
  }

  function headHtml(){
    function chip(k){
      var on = st.field === k;
      return '<button class="chipbtn' + (on ? " on" : "") + (on && st.desc ? " desc" : "") +
        '" data-sort="' + k + '">' + SORTS[k] + ICONS.arw + '</button>';
    }
    return '<span class="r">序号</span>' +
      '<span class="r">' + chip("size") + '</span>' +
      '<span class="r">' + chip("added") + '</span>' +
      '<span class="r">' + chip("seeders") + '</span>' +
      '<span class="r">文件名称</span>' +
      '<span class="r">来源</span>';
  }

  var ctxEl = null;
  var textDragStarted = false;

  function closeCtx(){
    if (!ctxEl) return;
    var el = ctxEl;
    ctxEl = null;
    el.classList.add("closing");
    setTimeout(function(){ el.remove(); }, 150);
  }

  function dlLabel(){
    var key = (HC.settings && HC.settings.default_downloader) || "thunder";
    if (key === "115") return "115";
    if (key === "pikpak") return "PikPak";
    if (key === "all") return "全部";
    return "迅雷";
  }

  function clearDomSelection(){
    try{
      var sel = window.getSelection();
      if (sel) sel.removeAllRanges();
    }catch(e){}
  }

  function activeTextRow(){
    if (!st.textModeHash || !rowsEl) return null;
    return rowsEl.querySelector(".srow.text-mode");
  }

  function activeTitleEl(){
    var row = activeTextRow();
    return row ? row.querySelector(".c-title .tt") : null;
  }

  function getActiveSelectionText(){
    var tt = activeTitleEl();
    if (!tt) return "";
    var sel = window.getSelection ? window.getSelection() : null;
    if (!sel || sel.isCollapsed || !sel.rangeCount) return "";
    var range = sel.getRangeAt(0);
    if (!tt.contains(range.commonAncestorContainer)) return "";
    return sel.toString();
  }

  function exitTextMode(){
    if (!st.textModeHash) return;
    st.textModeHash = "";
    if (rowsEl){
      rowsEl.querySelectorAll(".srow.text-mode").forEach(function(r){
        r.classList.remove("text-mode");
        var ct = r.querySelector(".c-title");
        if (ct && ct.hasAttribute("data-orig-title")){
          ct.setAttribute("title", ct.getAttribute("data-orig-title") || "");
          ct.removeAttribute("data-orig-title");
        }
      });
    }
    clearDomSelection();
  }

  function enterTextMode(row){
    if (!row) return;
    var hash = row.dataset.hash;
    if (!hash) return;
    if (st.textModeHash === hash) return;
    exitTextMode();
    closeCtx();
    st.textModeHash = hash;
    row.classList.add("text-mode");
    var ct = row.querySelector(".c-title");
    if (ct && ct.hasAttribute("title")){
      ct.setAttribute("data-orig-title", ct.getAttribute("title") || "");
      ct.removeAttribute("title");
    }
    clearDomSelection();
  }

  function doCopySelectedText(picked){
    var text = String(picked || "");
    if (!text) return;
    HC.motion.copy(text).then(function(ok){
      if (ok){
        HC.sfx.play("copy");
        flash("已复制选中文本", "ok");
        exitTextMode();
      } else {
        HC.sfx.play("fail");
        HC.motion.toast("复制失败", "err");
      }
    });
  }

  function searchSelectedText(raw){
    var q = String(raw || "").trim();
    if (!q) return;
    exitTextMode();
    if (st.busy) go();
    inp.value = q;
    var clr = root && root.querySelector("#sentryClear");
    if (clr) clr.hidden = !q;
    go();
  }

  function openTextCtx(x, y, picked){
    closeCtx();
    ctxEl = document.createElement("div");
    ctxEl.className = "menu";
    ctxEl.style.left = x + "px";
    ctxEl.style.top = y + "px";
    ctxEl.style.transformOrigin = "top left";
    ctxEl.innerHTML =
      '<button class="mi" data-ta="copy">' + ICONS.copy + '复制选中</button>' +
      '<button class="mi" data-ta="search">' + ICONS.search + '搜选中词</button>';
    document.body.appendChild(ctxEl);
    ctxEl.style.left = Math.max(4, Math.min(x, window.innerWidth - ctxEl.offsetWidth - 8)) + "px";
    ctxEl.style.top = Math.max(4, Math.min(y, window.innerHeight - ctxEl.offsetHeight - 8)) + "px";
    ctxEl.addEventListener("mousedown", function(e){ e.preventDefault(); });
    ctxEl.addEventListener("click", function(e){
      var b = e.target.closest("[data-ta]");
      if (!b) return;
      closeCtx();
      if (b.dataset.ta === "copy") doCopySelectedText(picked);
      else if (b.dataset.ta === "search") searchSelectedText(picked);
    });
  }

  function openCtx(x, y){
    closeCtx();
    var anyCopied = HC.copied && selList().some(function(it){ return HC.copied.has(it); });
    ctxEl = document.createElement("div");
    ctxEl.className = "menu";
    ctxEl.style.left = x + "px";
    ctxEl.style.top = y + "px";
    ctxEl.style.transformOrigin = "top left";
    ctxEl.innerHTML =
      '<button class="mi" data-a="copy">' + ICONS.copy + '复制磁力</button>' +
      '<button class="mi" data-a="title">' + ICONS.copy + '复制标题</button>' +
      '<button class="mi" data-a="dl">' + ICONS.dl + '投递到' + dlLabel() + '</button>' +
      (anyCopied ? '<button class="mi" data-a="unmark">' + ICONS.clear + '清除已复制标记</button>' : '');
    document.body.appendChild(ctxEl);
    ctxEl.style.left = Math.max(4, Math.min(x, window.innerWidth - ctxEl.offsetWidth - 8)) + "px";
    ctxEl.style.top = Math.max(4, Math.min(y, window.innerHeight - ctxEl.offsetHeight - 8)) + "px";
    ctxEl.addEventListener("click", function(e){
      var b = e.target.closest("[data-a]");
      if (!b) return;
      closeCtx();
      if (b.dataset.a === "copy") doCopy();
      else if (b.dataset.a === "title") doCopyTitle();
      else if (b.dataset.a === "unmark"){
        if (HC.copied) HC.copied.unmark(selList());
        syncCopiedRows();
      } else doSend();
    });
  }

  function magnetsOf(list){
    return list.map(function(it){ return it.magnet; }).filter(function(m){ return m; });
  }

  function overCap(n){
    if (n <= HC.MAGNET_CAP) return false;
    flash("已选 " + n + " 条，一次最多 " + HC.MAGNET_CAP + " 条", "err");
    return true;
  }

  function doCopy(){
    var list = selList();
    if (!list.length) return;
    var magnets = magnetsOf(list);
    var text = magnets.join("\n");
    if (!text){
      HC.motion.toast("选中项没有可用的磁力链接", "err");
      return;
    }
    if (overCap(magnets.length)) return;
    HC.motion.copy(text).then(function(ok){
      if (ok){
        if (HC.copied) HC.copied.mark(list.filter(function(it){ return it.magnet; }));
        syncCopiedRows();
        HC.sfx.play("copy");
        flash(magnets.length > 1 ? "已复制 " + magnets.length + " 条磁力" : "已复制磁力链接", "ok");
      } else { HC.sfx.play("fail"); HC.motion.toast("复制失败", "err"); }
    });
  }

  function doCopyTitle(){
    var list = selList();
    if (!list.length) return;
    var text = list.map(function(it){ return it.title; }).filter(function(t){ return t; }).join("\n");
    if (!text){
      HC.motion.toast("选中项没有标题", "err");
      return;
    }
    if (overCap(list.length)) return;
    HC.motion.copy(text).then(function(ok){
      if (ok) HC.sfx.play("copy");
      if (ok) flash(list.length > 1 ? "已复制 " + list.length + " 个标题" : "已复制标题", "ok");
      else { HC.sfx.play("fail"); HC.motion.toast("复制失败", "err"); }
    });
  }

  function doSend(){
    var list = selList();
    if (!list.length) return;
    var magnets = magnetsOf(list);
    if (!magnets.length){
      HC.motion.toast("选中项没有可用的磁力链接", "err");
      return;
    }
    if (overCap(magnets.length)) return;
    HC.api.deliver(magnets).then(function(r){
      if (r && r.ok){
        if (HC.copied) HC.copied.mark(list.filter(function(it){ return it.magnet; }));
        syncCopiedRows();
        HC.sfx.play("deliver");
      } else HC.sfx.play("fail");
      flash(r.message || (r.ok ? "已提交" : "投递失败"), r.ok ? "ok" : "err");
    }).catch(function(err){
      HC.sfx.play("fail");
      HC.motion.toast("投递失败：" + String(err && err.message ? err.message : err), "err");
    });
  }

  function reset(){
    cancelPaint();
    st.rev++;
    st.items = [];
    hashIdx = {};
    st.sel = {};
    st.anchor = "";
    st.textModeHash = "";
    st.open = {};
    st.userShut = {};
    st.autoBudget = 0;
    st.autoTried = {};
    filesMod.reset();
    st.filesCache = {};
    st.filesLoading = {};
    st.filesErr = {};
    st.errors = {};
    st.lines = [];
    st.strip = {};
    sortStamp = 0;
    st.cursor = -1;
    st.parsed = null;
    st.done = 0;
    st.total = 0;
    st.rawTotal = 0;
    st.dupCount = 0;
    st.dupKept = false;
    st.relaxed = "";
    st.settled = false;
    st.searched = false;
    st.token = null;
    st.challengeUntil = 0;
    st.skippedChallenges = {};
    st.autoOpenedChallenge = false;
    st.pending = [];
    nohashSeq = 0;
    renderTip();
  }

  var watchdogTimer = null;
  var WATCHDOG_MS = 60000;

  function clearWatchdog(){
    if (watchdogTimer){
      clearTimeout(watchdogTimer);
      watchdogTimer = null;
    }
  }

  function resetWatchdog(){
    clearWatchdog();
    if (!st.busy) return;
    watchdogTimer = setTimeout(function(){
      if (st.busy){
        abortSearch("搜索超时");
      }
    }, WATCHDOG_MS + Math.max(0, st.challengeUntil - performance.now()));
  }

  function dispatch(type, d){
    if (!st.busy) return false;
    if (st.token !== null){
      if (!d || d.token !== st.token) return false;
      if (type === "captcha" && d.wait_ms){
        st.challengeUntil = Math.max(st.challengeUntil || 0, performance.now() + d.wait_ms);
      }
      resetWatchdog();
      return true;
    }
    if (d && (st.pending || (st.pending = [])).length < 500){
      st.pending.push({type: type, d: d});
    }
    return false;
  }

  var hooks = null;

  function replayPending(){
    var queue = st.pending || [];
    st.pending = [];
    if (!hooks) return;
    queue.forEach(function(p){
      var fn = hooks[p.type];
      if (fn) fn(p.d);
    });
  }

  function abortSearch(msg){
    clearWatchdog();
    prog.flushHist();
    if (st.token) HC.api.cancelSearch(st.token);
    st.startSeq++;
    st.busy = false;
    st.token = 0;
    st.pending = [];
    goBtn.innerHTML = GO_BTN_INNER;
    goBtn.classList.remove("stop");
    prog.stop();
    drawerHide();
    finishRail();
    paintSrcs();
    if (msg) HC.motion.toast(msg, "err");
    renderRows();
  }

  function go(){
    if (st.hero){
      var heroInp = document.getElementById("heroInp");
      if (heroInp && heroInp.value.trim()) inp.value = heroInp.value.trim();
      hideHero();
    }
    if (st.busy){
      clearWatchdog();
      prog.flushHist();
      HC.api.cancelSearch(st.token);
      st.startSeq++;
      st.busy = false;
      st.token = 0;
      st.pending = [];
      Object.keys(st.strip).forEach(function(k){
        var cur = st.strip[k].state;
        if (cur === "pending" || cur === "busy" || cur === "challenge") st.strip[k] = {state:"cancel"};
      });
      if (Object.keys(st.strip).length) st.searched = true;
      prog.paintStrip();
      goBtn.innerHTML = GO_BTN_INNER;
      goBtn.classList.remove("stop");
      prog.stop();
      drawerHide();
      finishRail();
      paintSrcs();
      flash("已停止搜索", "warn");
      renderRows();
      paintBadge();
      return;
    }
    var q = inp.value.trim();
    if (!q) return;
    st.filterSource = "";
    st.query = q;
    st.qphrase = q.toLowerCase();
    st.qtokens = st.qphrase.split(/\s+/).filter(Boolean);
    st.hlRe = rank.buildHlRe(st.qtokens);
    reset();
    prog.start();
    st.busy = true;
    resetWatchdog();
    HC.sfx.play("start");
    renderRows();
    prog.paintStrip();
    paintBadge();
    st.failed = 0;
    drawerHide();
    resetRail();
    paintSrcs();
    goBtn.textContent = "停止";
    goBtn.classList.add("stop");
    st.startSeq++;
    var seq = st.startSeq;
    HC.api.startSearch(q).then(function(res){
      if (seq !== st.startSeq) return;
      if (!res || !res.ok){
        abortSearch(res && res.error);
        return;
      }
      st.token = res.token;
      st.total = res.total;
      st.parsed = res.query || null;
      st.rev++;
      prog.setProgress();
      paintSrcs();
      replayPending();
    }).catch(function(err){
      abortSearch(err && err.message ? err.message : String(err));
    });
  }

  function searchDone(){
    clearWatchdog();
    cancelPaint();
    prog.flushHist();
    st.busy = false;
    st.searched = true;
    st.rev++;
    goBtn.innerHTML = GO_BTN_INNER;
    goBtn.classList.remove("stop");
    prog.stop(true);
    st.errors = st.errors || {};
    var fails = Object.keys(st.errors).filter(function(k){ return k; }).length;
    var total = st.items.length;
    st.failed = Math.max(st.failed, fails);
    if (fails) HC.sfx.play("fail");
    else if (total) HC.sfx.play("done");
    paintBadge();
    paintSrcs();
    finishRail();
    drawerHide();
    Object.keys(st.strip).forEach(function(k){
      if (st.strip[k].state === "pending" || st.strip[k].state === "challenge") st.strip[k] = {state:"cancel"};
    });
    prog.paintStrip();
    var curRows = rowsEl.querySelectorAll(".srow");
    var curRow = st.cursor >= 0 ? curRows[st.cursor] : null;
    var curHash = curRow && curRow.dataset ? curRow.dataset.hash : "";
    renderRows();
    filesMod.autoExpand(filesMod.AUTO_TOTAL, true);
    if (curHash){
      var list = visible();
      for (var i = 0; i < list.length; i++){
        if (list[i].hash === curHash){ st.cursor = i; break; }
      }
      paintCursor();
    }
    paintBadge();
  }

  function showHero(){
    st.hero = true;
    if (!root || !root.isConnected) return;
    if (root.querySelector(".hero")) return;
    var hero = document.createElement("div");
    hero.className = "hero";
    hero.innerHTML =
      '<div class="hero-in">' +
        '<img class="brandmark" src="assets/app-256.png" alt="">' +
        '<div class="hero-search">' + ICONS.search +
          '<input id="heroInp" placeholder="输入搜索内容" autocomplete="off" title="搜索 (Ctrl+K)">' +
          '<button class="sentry-clear" id="heroClear" type="button" tabindex="-1" hidden>' + ICONS.clear + '</button>' +
          '<button class="gobtn" id="heroGo">' + GO_BTN_INNER + '</button>' +
        '</div>' +
        '<div class="hero-srcs" id="heroSrcs"></div>' +
      '</div>';
    root.appendChild(hero);
    var heroInp = hero.querySelector("#heroInp");
    var heroClear = hero.querySelector("#heroClear");
    heroInp.addEventListener("input", function(){
      if (heroClear) heroClear.hidden = !this.value;
    });
    if (heroClear){
      heroClear.onclick = function(e){
        e.stopPropagation();
        heroInp.value = "";
        heroClear.hidden = true;
        heroInp.focus();
      };
    }
    hero.querySelector("#heroGo").onclick = go;
    heroInp.onkeydown = function(e){
      if (e.key === "Enter") go();
    };
    hero.querySelector("#heroSrcs").addEventListener("click", function(e){
      if (e.target.closest("[data-key]")) location.hash = "sources";
    });
    refreshSources();
    setTimeout(function(){ heroInp.focus(); }, 120);
  }

  function hideHero(){
    st.hero = false;
    var heroEl = root.querySelector(".hero");
    if (!heroEl) return;
    heroEl.classList.add("leave");
    setTimeout(function(){
      if (heroEl.parentNode) heroEl.parentNode.removeChild(heroEl);
    }, 280);
    root.classList.add("card-enter");
  }

  function applySettings(s){
    st.selbarOn = !!s && s.selbar === true;
    filesMod.setAutoFiles(!s || s.auto_files !== false);
    var style = s && s.progress_style === "flow" ? "flow" : "segment";
    var line = !s || s.progress_line !== false;
    var dlMs = s ? parseInt(s.soft_deadline_ms, 10) : NaN;
    var deadline = isNaN(dlMs) ? 3000 : dlMs;
    if (st.progStyle !== style || st.progLineOn !== line || st.deadline !== deadline){
      st.progStyle = style;
      st.progLineOn = line;
      st.deadline = deadline;
      prog.build();
    }
    updateSelUI(true);
  }

  var paintT = null;

  function schedulePaint(){
    if (paintT) return;
    paintT = requestAnimationFrame(function(){
      paintT = null;
      var bumped = st.pendingBumped, fresh = st.pendingFresh || 0;
      var arrived = st.pendingArrived;
      st.pendingBumped = {};
      st.pendingFresh = 0;
      st.pendingArrived = [];
      if (!rowsEl || !rowsEl.isConnected) return;
      var hasBumped = false;
      for (var k in bumped){ hasBumped = true; break; }
      if (st.field){
        renderRows();
        updateSelUI();
      } else {
        if (hasBumped) refreshRows(bumped);
        if (fresh && (st.renderedCount || 0) < CHUNK_SIZE) appendRows(fresh);
      }
      paintBadge();
      filesMod.autoExpand(filesMod.AUTO_EARLY, false, arrived);
    });
  }

  function cancelPaint(){
    if (paintT){
      cancelAnimationFrame(paintT);
      paintT = null;
    }
    st.pendingBumped = {};
    st.pendingFresh = 0;
    st.pendingArrived = [];
  }

  function maybeAutoOpenChallenge(){
    if (!st.busy || st.autoOpenedChallenge || st.items.length > 0) return;
    var challengeKeys = [];
    var keys = Object.keys(st.strip);
    for (var i = 0; i < keys.length; i++){
      var k = keys[i];
      var s = st.strip[k] && st.strip[k].state;
      if (s === "pending" || s === "busy") return;
      if (s === "challenge") challengeKeys.push(k);
    }
    if (!challengeKeys.length) return;
    st.autoOpenedChallenge = true;
    if (HC.api && HC.api.openChallenge) HC.api.openChallenge(challengeKeys[0]);
  }

  function buildHooks(){
    return {
      captcha: function(d){
        if (!dispatch("captcha", d)) return;
        var k = d && d.key;
        if (!k) return;
        var name = st.names[k] || k;
        if (d.state === "dismissed"){
          st.skippedChallenges[k] = true;
          return;
        }
        prog.onChallenge(d);
        if (d.state === "pending"){
          drawerShow(name, "待验证", false);
          maybeAutoOpenChallenge();
        }
      },
      start: function(d){
        if (!dispatch("start", d)) return;
        prog.onSourceStart(d);
      },
      source: function(d){
        if (!dispatch("source", d)) return;
        st.done += 1;
        prog.onSourceFinish(d);
        var name = st.names[d.key] || d.key;
        var ss = d.state || (d.err ? "err" : (d.count ? "ok" : "empty"));
        var wasChallenge = !!st.skippedChallenges[d.key]
          || (st.strip[d.key] && st.strip[d.key].state === "challenge");
        if (d.outcome === "cancel"){
          if (wasChallenge){
            st.lines.push({text: name + "：已跳过", bad: false});
            drawerShow(name, "已跳过", false);
            st.strip[d.key] = {state:"skip"};
          } else {
            st.lines.push({text: name + "：已停止", bad: false});
            st.strip[d.key] = {state:"cancel"};
          }
        } else if (ss === "err"){
          st.lines.push({text: name + "：失败（" + (d.err || "请求失败") + "）", bad: true});
          st.failed += 1;
          drawerShow(name, "失败", true);
          st.strip[d.key] = {state:"err", err:d.err};
        } else if (ss === "empty"){
          st.lines.push({text: name + "：无结果", bad: false});
          drawerShow(name, "无结果", false);
          st.strip[d.key] = {state:"empty"};
        } else if (ss === "warn"){
          var why = d.err || "提示";
          st.lines.push({text: name + "：" + why, bad: false});
          drawerShow(name, why, false);
          st.strip[d.key] = {state:"warn", err:d.err, count:d.count};
        } else {
          st.lines.push({text: name + "：" + d.count + " 条" +
                         (d.fuzzy ? "（未使用关键词）" : ""), bad: false});
          drawerShow(name, d.count + " 条", false);
          st.strip[d.key] = {state:"ok", count:d.count, fuzzy:!!d.fuzzy,
                             cached:!!d.cached};
        }
        renderTip();
        prog.paintStrip();
        paintBadge();
        paintSrcs();
        maybeAutoOpenChallenge();
      },
      settled: function(d){
        if (!dispatch("settled", d)) return;
        st.settled = true;
        renderRows();
        paintBadge();
        prog.paintStrip();
        paintSrcs();
      },
      batch: function(d){
        if (!dispatch("batch", d)) return;
        var fresh = 0, bumped = null;
        d.items.forEach(function(it){
          if (!it.hash) it.hash = "nohash-" + (++nohashSeq);
          var pos = indexOfHash(it.hash);
          if (pos >= 0){
            st.items[pos] = it;
            (bumped || (bumped = {}))[it.hash] = true;
          } else {
            hashIdx[it.hash] = st.items.length;
            st.items.push(it);
            fresh++;
          }
        });
        if (st.settled) st.rev++;
        else if (st.field && performance.now() - sortStamp > SORT_THROTTLE_MS){
          sortStamp = performance.now();
          st.rev++;
        }
        if (bumped) for (var bk in bumped) st.pendingBumped[bk] = true;
        st.pendingFresh += fresh;
        for (var ai = 0; ai < d.items.length; ai++) st.pendingArrived.push(d.items[ai]);
        schedulePaint();
      },
      done: function(d){
        if (!dispatch("done", d)) return;
        st.errors = d.errors || {};
        st.rawTotal = Number(d.raw) || 0;
        st.dupCount = Number(d.dup) || 0;
        st.relaxed = d.relaxed || "";
        st.dupKept = d.kept === true;
        var fatal = st.errors[""];
        if (fatal){
          st.lines.unshift({text: fatal, bad: true});
          renderTip();
          tipEl.classList.add("show");
        }
        if (d.hardStopped) flash("已到搜索时限，只列出已收到的结果", "warn");
        searchDone();
      }
    };
  }

  function mount(mountEl){
    root = document.createElement("div");
    root.className = "app";

    root.innerHTML =
      '<div class="card">' +
        '<div class="bar">' +
          '<div class="group">' +
            '<div class="data-island">' +
              '<div class="chk-wrap" id="ckWrap" title="全选 (Ctrl+A)">' +
                '<button class="cb" id="ckAll"></button>' +
                '<span class="allabel">全选</span>' +
              '</div>' +
              '<div class="crewwrap">' +
                '<button class="crew res" id="crewRes" type="button">' +
                  '<span class="k" id="rsCount">共 0 条</span>' +
                  '<span class="k" id="rsSrcs">0/0 源' + CHEV + '</span>' +
                '</button>' +
                '<div class="chiptip" id="tip"></div>' +
              '</div>' +
              '<span class="drw-wrap" id="drw"><span class="drw">' +
                '<span class="ar"></span><span class="nm" id="dwName"></span>' +
                '<span class="vl" id="dwVal"></span>' +
              '</span></span>' +
              '<span class="rail" id="rsRailBox"><i id="rsRail"></i></span>' +
            '</div>' +
            '<div class="net-island">' +
              '<button class="crew net busy" id="crewNet" type="button">' +
                '<span class="k exit" id="ntExit"><span class="ndot"></span>' +
                  '<span class="tx">检测中</span>' + CHEV + '</span>' +
                '<span class="k aux" id="ntSpeed">↓ 0 KB/s</span>' +
              '</button>' +
            '</div>' +
          '</div>' +
          '<div class="sentry">' + ICONS.search +
            '<input id="inp" placeholder="输入搜索内容" autocomplete="off" title="搜索 (Ctrl+K)">' +
            '<button class="sentry-clear" id="sentryClear" type="button" tabindex="-1" hidden>' + ICONS.clear + '</button>' +
            '<button class="gobtn" id="goBtn">搜索</button>' +
          '</div>' +
          '<div class="group">' +
            '<button class="iconbtn" id="btnTheme" title="主题">' +
              (document.documentElement.classList.contains("dark") ? ICONS.sun : ICONS.moon) +
            '</button>' +
            '<button class="iconbtn" id="btnCfg" title="设置">' + ICONS.gear + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="progrow">' +
          '<div class="progress" id="prog"><div class="track"><div class="fill"></div></div></div>' +
          '<span class="progclock" id="progClock"></span>' +
        '</div>' +
        '<div class="srcstrip" id="srcstrip" hidden></div>' +
        '<div class="div"></div>' +
        '<div class="shead" id="shead" role="presentation">' + headHtml() + '</div>' +
        '<div class="rows" id="rows" role="grid" tabindex="0" aria-label="搜索结果" aria-rowcount="0"></div>' +
      '</div>';

    mountEl.appendChild(root);
    rowsEl = root.querySelector("#rows");
    filesMod.attach(rowsEl);
    var scrollRaf = 0;
    rowsEl.addEventListener("scroll", function(){
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(function(){
        scrollRaf = 0;
        checkMoreRows();
      });
    });
    crewRes = root.querySelector("#crewRes");
    rsCount = root.querySelector("#rsCount");
    rsSrcs = root.querySelector("#rsSrcs");
    rsRailBox = root.querySelector("#rsRailBox");
    rsRail = root.querySelector("#rsRail");
    drwWrap = root.querySelector("#drw");
    drw = root.querySelector(".drw");
    dwName = root.querySelector("#dwName");
    dwVal = root.querySelector("#dwVal");
    crewNet = root.querySelector("#crewNet");
    ntExit = root.querySelector("#ntExit");
    ntSpeed = root.querySelector("#ntSpeed");
    tipEl = root.querySelector("#tip");
    ckAllEl = root.querySelector("#ckAll");
    inp = root.querySelector("#inp");
    goBtn = root.querySelector("#goBtn");
    headEl = root.querySelector("#shead");
    progEl = root.querySelector("#prog");
    stripEl = root.querySelector("#srcstrip");
    prog.attach(progEl, stripEl);
    stripEl.addEventListener("click", function(e){
      var skipBtn = e.target.closest("[data-skip]");
      if (skipBtn){
        e.stopPropagation();
        var sk = skipBtn.dataset.skip;
        if (sk){
          st.skippedChallenges[sk] = true;
          if (HC.api && HC.api.dismissChallenge) HC.api.dismissChallenge(sk);
        }
        return;
      }
      var tile = e.target.closest(".stile");
      if (!tile) return;
      var k = tile.dataset.key;
      if (!k) return;
      if (tile.classList.contains("challenge")){
        if (HC.api && HC.api.openChallenge) HC.api.openChallenge(k);
        return;
      }
      if (st.filterSource === k){
        st.filterSource = "";
      } else {
        st.filterSource = k;
      }
      prog.paintStrip();
      renderRows();
      updateSelUI();
    });
    stripEl.addEventListener("contextmenu", function(e){
      var tile = e.target.closest(".stile.challenge");
      if (!tile) return;
      e.preventDefault();
      var k = tile.dataset.key;
      if (k){
        st.skippedChallenges[k] = true;
        if (HC.api && HC.api.dismissChallenge) HC.api.dismissChallenge(k);
      }
    });
    paintBadge(true);

    var srcLoaded = false;
    function loadSourcesOnce(){
      if (srcLoaded) return;
      srcLoaded = HC.api.isLive();
      refreshSources();
    }
    loadSourcesOnce();
    var cachedNet = HC.getNetStatus ? HC.getNetStatus() : null;
    st.netState = cachedNet && HC.netState ? HC.netState(cachedNet) : null;
    paintNetCrew();
    checkNetwork(false);
    clearInterval(speedTimer);
    speedTimer = setInterval(tickSpeed, 1000);

    hooks = buildHooks();
    HC.api.onSearch(hooks);

    var sentryClear = root.querySelector("#sentryClear");
    inp.addEventListener("input", function(){
      if (sentryClear) sentryClear.hidden = !this.value;
    });
    if (sentryClear){
      sentryClear.onclick = function(e){
        e.stopPropagation();
        inp.value = "";
        sentryClear.hidden = true;
        inp.focus();
      };
    }
    root.querySelector(".sentry").addEventListener("click", function(e){
      if (e.target === goBtn) return;
      inp.focus();
    });
    goBtn.onclick = go;
    inp.onkeydown = function(e){
      if (e.key === "Enter") go();
    };

    root.querySelector("#btnTheme").onclick = function(){
      var isDark = document.documentElement.classList.contains("dark");
      var next = isDark ? "light" : "dark";
      if (HC.applyTheme) HC.applyTheme(next);
      if (HC.settings) HC.settings.theme = next;
      if (HC.api && HC.api.saveSettings) HC.api.saveSettings({ theme: next });
    };

    var themeMo = new MutationObserver(function(){
      var btn = root ? root.querySelector("#btnTheme") : null;
      if (btn){
        var isDark = document.documentElement.classList.contains("dark");
        btn.innerHTML = isDark ? ICONS.sun : ICONS.moon;
      }
    });
    themeMo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    root.querySelector("#btnCfg").onclick = function(){
      location.hash = "settings";
    };
    crewRes.onclick = function(){
      location.hash = "sources";
    };
    crewNet.onclick = function(){
      HC.settingsDefaultPane = "network";
      location.hash = "settings";
    };
    crewRes.addEventListener("mouseenter", function(){
      if (st.lines.length) tipEl.classList.add("show");
    });
    crewRes.addEventListener("mouseleave", function(){
      tipEl.classList.remove("show");
    });
    crewRes.addEventListener("focus", function(){
      if (st.lines.length) tipEl.classList.add("show");
    });
    crewRes.addEventListener("blur", function(){
      tipEl.classList.remove("show");
    });

    var ckWrap = root.querySelector("#ckWrap");
    if (ckWrap){
      ckWrap.onclick = function(){
        var on = !(selCount() > 0 && selCount() === visible().length);
        st.sel = {};
        if (on){
          visible().forEach(function(it){ st.sel[it.hash] = true; });
          st.anchor = "";
        }
        updateSelUI();
      };
    }

    headEl.addEventListener("click", function(e){
      var cell = e.target.closest("[data-sort]");
      if (!cell) return;
      var k = cell.dataset.sort;
      if (st.field === k){
        if (!st.desc) st.desc = true;
        else { st.field = ""; st.desc = false; }
      } else {
        st.field = k;
        st.desc = false;
      }
      headEl.innerHTML = headHtml();
      renderRows();
      updateSelUI();
    });

    rowsEl.addEventListener("click", function(e){
      if (mq.consumeJustMarqueed()) return;
      if (st.textModeHash){
        if (textDragStarted || (e.target.closest(".srow.text-mode .c-title") && !e.target.closest(".fchev"))){
          return;
        }
        exitTextMode();
      }
      var chev = e.target.closest(".fchev");
      if (chev){
        var ch = chev.dataset.hash;
        if (st.open[ch]){ delete st.open[ch]; st.userShut[ch] = true; }
        else { st.open[ch] = true; delete st.userShut[ch]; delete st.filesErr[ch]; }
        filesMod.renderPanels();
        return;
      }
      if (e.target.closest(".fpanel")) return;
      var row = e.target.closest(".srow");
      if (!row){
        st.sel = {};
        st.anchor = "";
        updateSelUI();
        return;
      }
      var hash = row.dataset.hash;
      var vlist = visible(), cIdx = -1;
      vlist.forEach(function(it, i){
        if (it.hash === hash) cIdx = i;
      });
      st.cursor = cIdx;
      paintCursor();
      if (e.shiftKey && st.anchor){
        var list = visible();
        var a = -1, b = -1;
        list.forEach(function(it, i){
          if (it.hash === st.anchor) a = i;
          if (it.hash === hash) b = i;
        });
        if (a >= 0 && b >= 0){
          st.sel = {};
          if (a > b){ var t = a; a = b; b = t; }
          for (var i = a; i <= b; i++) st.sel[list[i].hash] = true;
        }
      } else if (e.ctrlKey || e.metaKey){
        if (st.sel[hash]) delete st.sel[hash];
        else st.sel[hash] = true;
        st.anchor = hash;
      } else {
        st.sel = {};
        st.sel[hash] = true;
        st.anchor = hash;
      }
      updateSelUI();
    });

    mq.bind(rowsEl);

    rowsEl.addEventListener("dblclick", function(e){
      if (e.target.closest(".fchev, .fpanel")) return;
      var row = e.target.closest(".srow");
      if (!row) return;
      if (st.textModeHash === row.dataset.hash) return;
      st.sel = {};
      st.sel[row.dataset.hash] = true;
      st.anchor = row.dataset.hash;
      updateSelUI();
      enterTextMode(row);
    });

    rowsEl.addEventListener("contextmenu", function(e){
      var row = e.target.closest(".srow");
      if (!row) return;
      e.preventDefault();
      if (st.textModeHash && row.dataset.hash === st.textModeHash){
        var picked = getActiveSelectionText();
        if (picked && picked.trim()){
          openTextCtx(e.clientX, e.clientY, picked);
          return;
        }
        exitTextMode();
      } else if (st.textModeHash){
        exitTextMode();
      }
      if (!st.sel[row.dataset.hash]){
        st.sel = {};
        st.sel[row.dataset.hash] = true;
        st.anchor = row.dataset.hash;
        updateSelUI();
      }
      openCtx(e.clientX, e.clientY);
    });

    if (mount._docDown) document.removeEventListener("pointerdown", mount._docDown, true);
    if (mount._docClick) document.removeEventListener("click", mount._docClick);
    if (mount._docKey) document.removeEventListener("keydown", mount._docKey);

    mount._docDown = function(e){
      textDragStarted = !!(st.textModeHash && e.button === 0 && e.target.closest &&
        e.target.closest(".srow.text-mode .c-title") && !e.target.closest(".fchev"));
    };
    mount._docClick = function(e){
      if (ctxEl && !e.target.closest(".menu")) closeCtx();
      if (textDragStarted){
        textDragStarted = false;
        return;
      }
      if (st.textModeHash && !e.target.closest(".srow.text-mode .c-title") && !e.target.closest(".menu")){
        exitTextMode();
      }
    };
    mount._docKey = function(e){
      if (!root || !root.isConnected) return;
      if (document.querySelector(".backdrop")) return;
      var tag = (e.target && e.target.tagName || "").toLowerCase();
      if (e.key === "Escape"){
        if (ctxEl){ closeCtx(); return; }
        if (st.textModeHash){ exitTextMode(); return; }
        var act = document.activeElement;
        var inSearch = act === inp || (act && act.id === "heroInp");
        if (inSearch){
          if (act.value){
            act.value = "";
            var cBtn = act.id === "heroInp" ? document.getElementById("heroClear") : document.getElementById("sentryClear");
            if (cBtn) cBtn.hidden = true;
            return;
          }
          act.blur();
          return;
        }
        if (selCount()){
          st.sel = {};
          st.anchor = "";
          updateSelUI();
          return;
        }
        if (!st.hero) showHero();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "c" || e.key === "C")){
        if (st.textModeHash){
          var picked = getActiveSelectionText();
          if (picked){
            e.preventDefault();
            doCopySelectedText(picked);
          }
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "a" || e.key === "A")){
        if (tag === "input" || tag === "textarea") return;
        e.preventDefault();
        if (st.textModeHash){
          var tt = activeTitleEl();
          if (tt && window.getSelection){
            var range = document.createRange();
            range.selectNodeContents(tt);
            var sel = window.getSelection();
            sel.removeAllRanges();
            sel.addRange(range);
          }
          return;
        }
        if (!visible().length) return;
        st.sel = {};
        visible().forEach(function(it){ st.sel[it.hash] = true; });
        updateSelUI();
      }
      if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K" || e.key === "f" || e.key === "F")){
        e.preventDefault();
        exitTextMode();
        var heroInp = st.hero ? document.getElementById("heroInp") : null;
        var targetInp = heroInp || inp;
        if (targetInp){
          targetInp.focus();
          targetInp.select();
        }
        return;
      }
      if (st.textModeHash) return;
      if (st.hero) return;
      var act = document.activeElement;
      var inSearchBox = act === inp || (act && act.id === "heroInp");
      var arrows = e.key === "ArrowDown" || e.key === "ArrowUp";
      if (tag === "textarea") return;
      if (tag === "input" && !(inSearchBox && arrows)) return;
      var list = visible();
      if (!list.length) return;
      if (arrows){
        e.preventDefault();
        var dir = e.key === "ArrowDown" ? 1 : -1;
        if (st.cursor < 0) st.cursor = dir > 0 ? 0 : list.length - 1;
        else st.cursor = Math.max(0, Math.min(list.length - 1, st.cursor + dir));
        paintCursor();
        if (inSearchBox && rowsEl) rowsEl.focus();
        return;
      }
      if (e.key === "Enter" && st.cursor >= 0){
        var crow = rowsEl ? rowsEl.querySelector(".srow.cursor") : null;
        var cbtn = crow && crow.querySelector(".fchev");
        if (cbtn){
          e.preventDefault();
          cbtn.click();
        }
        return;
      }
      if (e.key === " " && st.cursor >= 0){
        e.preventDefault();
        var it = list[st.cursor];
        if (it){
          if (st.sel[it.hash]) delete st.sel[it.hash];
          else st.sel[it.hash] = true;
          st.anchor = it.hash;
          updateSelUI();
        }
      }
    };
    document.addEventListener("pointerdown", mount._docDown, true);
    document.addEventListener("click", mount._docClick);
    document.addEventListener("keydown", mount._docKey);

    renderRows();
    paintBadge();

    var rowsBox = root.querySelector(".rows");
    function syncScrollbar(){
      var sbw = rowsBox.offsetWidth - rowsBox.clientWidth;
      root.style.setProperty("--sbw", sbw + "px");
    }
    syncScrollbar();
    if (mount._ro) mount._ro.disconnect();
    if (window.ResizeObserver){
      mount._ro = new ResizeObserver(syncScrollbar);
      mount._ro.observe(rowsBox);
    }

    selbarEl = document.createElement("div");
    selbarEl.id = "selbar";
    selbarEl.className = "selbar";
    selbarEl.innerHTML =
      '<span class="st">已选 <b id="selN">0</b> 条</span>' +
      '<span class="sdiv"></span>' +
      '<button class="sbtn" data-s="copy">复制磁力</button>' +
      '<button class="sbtn" data-s="title">复制标题</button>' +
      '<button class="sbtn primary" data-s="dl">投递 ' + dlLabel() + '</button>' +
      '<span class="ssp"></span>' +
      '<button class="sclose" data-s="close">' +
        '<svg width="12" height="12" viewBox="-1 -1 16 16" fill="none"><path d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>' +
      '</button>';
    root.appendChild(selbarEl);
    selbarEl.addEventListener("click", function(e){
      var b = e.target.closest("[data-s]");
      if (!b) return;
      if (b.dataset.s === "copy") doCopy();
      else if (b.dataset.s === "title") doCopyTitle();
      else if (b.dataset.s === "dl") doSend();
      else {
        st.sel = {};
        st.anchor = "";
        updateSelUI();
      }
    });

    HC.api.getSettings().then(applySettings);
    HC.api.onLive(function(){
      loadSourcesOnce();
      HC.api.getSettings().then(applySettings);
    });
    if (mount._unsubCopied) mount._unsubCopied();
    if (HC.copied && HC.copied.subscribe){
      mount._unsubCopied = HC.copied.subscribe(syncCopiedRows);
    }

    if (st.hero) showHero();

    HC.views.search.st = st;
  }

  HC.views.search = {
    mount: mount,
    enterHero: showHero,
    toggleHero: function(){
      if (root && root.querySelector(".hero")) hideHero();
      else showHero();
    }
  };
})();
