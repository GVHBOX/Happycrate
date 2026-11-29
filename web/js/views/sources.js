(function(){
  var HC = window.HC || (window.HC = {});
  HC.views = HC.views || {};

  var api = HC.api, store = HC.store, M = HC.motion;
  var esc = M.esc;

  var ICON = {
    drag:'<svg width="12" height="16" viewBox="-2 0 16 16" fill="none"><circle cx="3" cy="3" r="1.2" fill="currentColor"/><circle cx="9" cy="3" r="1.2" fill="currentColor"/><circle cx="3" cy="8" r="1.2" fill="currentColor"/><circle cx="9" cy="8" r="1.2" fill="currentColor"/><circle cx="3" cy="13" r="1.2" fill="currentColor"/><circle cx="9" cy="13" r="1.2" fill="currentColor"/></svg>',
    info:'<svg width="14" height="14" viewBox="-1 -1 16 16" fill="none"><circle cx="7" cy="7" r="5.4" stroke="currentColor" stroke-width="1.3"/><path d="M7 6.3v3.4" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><circle cx="7" cy="4.3" r=".8" fill="currentColor"/></svg>',
    bolt:'<svg width="14" height="14" viewBox="-1 -1 16 16" fill="none"><path d="M7.7 1.4L3.1 7.8h3.2l-.5 4.8 4.9-6.6H7.4l.3-4.6Z" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/></svg>',
    load:'<svg width="14" height="14" viewBox="-1 -1 16 16" fill="none"><circle cx="7" cy="7" r="5.2" stroke="currentColor" stroke-width="1.6" stroke-dasharray="25 8" stroke-linecap="round"/></svg>',
    close:'<svg width="14" height="14" viewBox="-1 -1 16 16" fill="none"><path d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
    list:'<svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M4.6 4.4h9M4.6 8h9M4.6 11.6h9" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="2.3" cy="4.4" r="1" fill="currentColor"/><circle cx="2.3" cy="8" r="1" fill="currentColor"/><circle cx="2.3" cy="11.6" r="1" fill="currentColor"/></svg>',
    copy:'<svg width="14" height="14" viewBox="-1 -1 16 16" fill="none"><rect x="4.6" y="4.6" width="7" height="7" rx="1.4" stroke="currentColor" stroke-width="1.3"/><path d="M9.4 4.6V3.6a1 1 0 0 0-1-1H3.6a1 1 0 0 0-1 1v4.8a1 1 0 0 0 1 1h1" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></svg>',
    chev:'<svg width="10" height="10" viewBox="-3 -3 16 16" fill="none"><path d="M2 3.5 L5 6.5 L8 3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  function healthClass(s){
    if (s.probing) return "na";
    return stateOf(s);
  }

  function healthText(s){
    if (s.probing) return '<span class="d">·</span><span class="d">·</span><span class="d">·</span>';
    var h = s.health || {};
    var outs = h.outcomes || [];
    var state = stateOf(s);
    if (state === "err"){
      var last = outs.filter(function(o){
        return o && o !== "cancel";
      }).pop() || "";
      return esc(OUTCOME_TEXT[last] || h.err || "请求失败");
    }
    if (state === "empty") return "无结果";
    if (state === "warn"){
      var w = outs.slice().reverse().find(function(o){
        return o && o !== "ok" && o !== "slow" && o !== "cancel";
      }) || "";
      return esc(OUTCOME_TEXT[w] || "—");
    }
    if (state === "na" || !h.ms) return "—";
    return h.ms >= 1000 ? (h.ms / 1000).toFixed(1) + "s" : h.ms + "ms";
  }

  function rowHtml(s, i, st){
    var anim = st.firstPaint
      ? "animation:rowIn .3s var(--land) both " + Math.min(i, 10) * 28 + "ms;"
      : "";

    var action = "";
    if (s.key === "javdb"){
      action = s.signedIn
        ? '<span class="source-login-state">已登录</span>'
        : '<button class="btn btn-ghost source-login" type="button" data-javdb-login aria-label="登录 JavDB">登录</button>';
    } else if (s.webview){
      action = '<button class="btn btn-ghost source-login" type="button" data-verify-source="' + esc(s.key) + '" aria-label="验证 ' + esc(s.label) + '">验证</button>';
    }
    var name = '<span class="name">' + esc(s.label) + '</span>';
    if (action) name = '<span class="source-name">' + name + action + '</span>';

    return '<div class="row' + (s.enabled ? "" : " off") + '" data-key="' + esc(s.key) + '" style="' + anim + '">' +
      '<span class="handle" data-drag="' + esc(s.key) + '">' + ICON.drag + '</span>' +
      '<span><button class="sw ' + (s.enabled ? "" : "off") + '" aria-pressed="' + (s.enabled ? "true" : "false") + '" aria-label="' + esc(s.label) + '" data-sw="' + esc(s.key) + '"></button></span>' +
      '<span class="namecell">' + name +
        '<div class="addr">' + esc(s.addr) + '</div></span>' +
      '<span class="health"><span class="ms ' + healthClass(s) + (s.just ? " up" : "") + '">' +
        healthText(s) + '</span><span class="hd ' + healthClass(s) + '"></span></span>' +
      '</div>';
  }

  var openModal = HC.motion.openModal;
  var closeModal = HC.motion.closeModal;

  var OUTCOME_TEXT = {
    timeout: "超时", net: "无法连接", http403: "403 拒绝", http429: "429 限流",
    http5xx: "服务异常", http4xx: "请求被拒", parse: "解析失败",
    http451: "451 地区受限", blocked: "人机验证拦截", shape: "结果页结构不符",
    login: "部分影片需登入 JavDB 查看",
    unknown: "请求失败", empty: "无结果", err: "请求失败"
  };

  var stateOf = HC.stateOf || function(s){ return "na"; };

  function showBadModal(){
    api.sourceIssues().then(function(res){
      var issues = res || [];
      if (!issues.length){ M.toast("没有异常源"); return; }

      var body = issues.map(function(it){
        return '<div class="issue"><span class="ib ' + esc(it.kind) + '"></span>' +
          '<div class="ibody"><div class="ihead">' + esc(it.label) +
            '<span class="iaddr">' + esc(it.addr) + '</span></div>' +
          '<div class="iline">' + esc(it.detail) + '</div></div></div>';
      }).join("");

      openModal(
        '<div class="dhead"><div class="tile">' + ICON.info + '</div>' +
        '<div class="dtitle">异常详情</div><div class="spacer"></div>' +
        '<button class="iconbtn" data-close>' + ICON.close + '</button></div>' +
        '<div class="div"></div>' +
        '<div class="mbody"><div class="issues">' + body + '</div></div>' +
        '<div class="mfoot"><div class="spacer"></div>' +
          '<button class="btn btn-ghost" data-close>关闭</button></div>',
        true
      );
    }).catch(function(e){
      M.toast(String(e && e.message ? e.message : e), "err");
    });
  }

  var root = null, rowsEl = null;

  window.__onJavdbSession = function(signedIn){
    var source = store.byKey("javdb");
    if (!source) return;
    source.signedIn = signedIn;
    if (root && root.isConnected) renderRows();
  };

  function reload(){
    api.listSources().then(function(list){
      store.set({sources: list});
    });
  }

  function renderRows(){
    var st = store.get();
    var list = store.visible();
    rowsEl.innerHTML = "";
    list.forEach(function(s, i){
      var wrap = document.createElement("div");
      wrap.innerHTML = rowHtml(s, i, st);
      rowsEl.appendChild(wrap.firstChild);
    });
    if (!list.length){
      var empty = document.createElement("div");
      empty.className = "empty";
      empty.textContent = st.filter ? "没有匹配的数据源" : "还没有数据源";
      rowsEl.appendChild(empty);
    }
    st.firstPaint = false;
  }

  function updateStatus(){
    var st = store.get();
    var list = store.visible();
    var badge = store.badCount();

    var statusEl = root.querySelector("#status");
    if (st.probing){
      statusEl.innerHTML = "正在测速… " + st.probeDone + "/" + st.probeTotal;
    } else {
      var prefix = st.filter
        ? "匹配 " + list.length + " / " + st.sources.length + " 个源"
        : "共 " + st.sources.length + " 个源";
      var emptyN = store.emptyCount();
      statusEl.innerHTML = prefix + " · 已启用 " + store.enabledCount() + " 个" +
        (badge ? ' · <a class="badlink" href="#">' + badge + " 个异常</a>" : "") +
        (emptyN ? ' · <span class="muted">' + emptyN + " 个无结果</span>" : "");
    }
  }

  function render(){
    if (!root) return;
    renderRows();
    updateStatus();
  }

  function mount(mountEl){
    root = document.createElement("div");
    root.className = "app";
    root.innerHTML =
      '<div class="card">' +
        '<div class="dhead"><div class="tile">' + ICON.list + '</div>' +
          '<div class="dtitle">数据源管理</div><div class="spacer"></div>' +
          '<button class="iconbtn" id="btnClose" title="关闭">' + ICON.close + '</button></div>' +
        '<div class="div"></div>' +
        '<div class="bar">' +
          '<div class="group">' +
            '<button class="btn btn-ghost" id="btnProbe"><span class="i-bolt">' + ICON.bolt + '</span><span class="i-load">' + ICON.load + '</span><span id="btnProbeLbl">测速</span></button>' +
          '</div>' +
          '<div class="spacer"></div>' +
          '<div class="search"><svg width="14" height="14" viewBox="-1 -1 16 16" fill="none">' +
            '<circle cx="6" cy="6" r="4.6" stroke="currentColor" stroke-width="1.4"/>' +
            '<path d="M9.6 9.6L12.6 12.6" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>' +
            '<input id="search" placeholder="搜索源名称或地址" autocomplete="off"></div>' +
        '</div>' +
        '<div class="thead"><span></span><span>启用</span><span>数据源</span>' +
          '<span class="r">状态</span></div>' +
        '<div class="rows" id="rows"></div>' +
        '<div class="dfoot"><div class="dot"></div><span class="status" id="status"></span>' +
          '<div class="spacer"></div>' +
        '</div>' +
      '</div>';

    mountEl.appendChild(root);
    rowsEl = root.querySelector("#rows");

    api.selftest().then(function(r){
      if (!r.ok && r.missing && r.missing.length){
        M.toast("数据源结构异常", "long");
      }
    }).catch(function(){});

    root.querySelector("#search").addEventListener("input", function(){
      store.set({filter: this.value});
    });

    function onSaveResult(promise){
      if (!promise || !promise.then) return;
      promise.then(function(r){
        if (r && !r.ok && r.reason){
          M.toast("保存失败：" + r.reason);
        }
      }).catch(function(){});
    }

    function paintProbeBtn(){
      var btn = root.querySelector("#btnProbe");
      if (!btn) return;
      btn.classList.toggle("busy", !!store.get().probing);
      var lbl = root.querySelector("#btnProbeLbl");
      if (lbl) lbl.textContent = store.get().probing ? "停止" : "测速";
    }

    function stopProbe(){
      api.probeCancel();
      store.set({probing: false});
      store.get().sources.forEach(function(s){ if (s.probing) s.probing = false; });
      paintProbeBtn();
      render();
    }

    root.querySelector("#btnProbe").onclick = function(){
      if (store.get().probing){ stopProbe(); return; }
      var st = store.get();
      var targets = st.sources.filter(function(s){ return s.enabled; });
      if (!targets.length){ M.toast("没有启用的数据源可测"); return; }
      store.set({probing: true, probeDone: 0, probeTotal: targets.length});
      paintProbeBtn();
      targets.forEach(function(s){ s.probing = true; });
      render();

      api.onProbeDone(function(){
        store.set({probing: false});
        store.get().sources.forEach(function(s){ if (s.probing) s.probing = false; });
        paintProbeBtn();
        render();
      });

      api.probeSources(null, function(key, res){
        var s = store.byKey(key);
        if (!s) return;
        s.probing = false;
        s.just = true;
        var outcomes = ((s.health && s.health.outcomes) || []).slice();
        outcomes.push(res.outcome || res.state);
        s.health = {
          ms: res.ms, err: res.err,
          outcomes: outcomes.slice(-5)
        };
        store.set({probeDone: store.get().probeDone + 1});
      }).catch(function(e){
        M.toast(String(e && e.message ? e.message : e), "err");
        store.set({probing: false});
        root.querySelector("#btnProbe").classList.remove("busy");
        targets.forEach(function(s){ s.probing = false; });
        render();
      });
    };

    rowsEl.addEventListener("click", function(e){
      var login = e.target.closest("[data-javdb-login]");
      if (login){
        login.disabled = true;
        api.javdbLogin().catch(function(error){
          M.toast(String(error), "err");
        }).finally(function(){ login.disabled = false; });
        return;
      }
      var verify = e.target.closest("[data-verify-source]");
      if (verify){
        var vkey = verify.dataset.verifySource;
        verify.disabled = true;
        verify.textContent = "验证中";
        api.verifySource(vkey).then(function(r){
          if (r && r.ok) M.toast(r.message || "验证通过", "ok");
          else if (r && r.cancelled) M.toast(r.message || "已取消");
          else if (r && r.message) M.toast(r.message, "err");
        }).catch(function(error){
          M.toast(String(error && error.message ? error.message : error), "err");
        }).finally(function(){
          verify.disabled = false;
          verify.textContent = "验证";
        });
        return;
      }
      var sw = e.target.closest("[data-sw]");
      if (!sw) return;
      var key = sw.dataset.sw, s = store.byKey(key);
      if (!s) return;
      s.enabled = !s.enabled;
      s.just = false;
      sw.classList.toggle("off", !s.enabled);
      sw.setAttribute("aria-pressed", String(s.enabled));
      var row = sw.closest(".row");
      row.classList.toggle("off", !s.enabled);
      var st = s.enabled ? healthClass(s) : "na";
      var ms = row.querySelector(".ms"), hd = row.querySelector(".hd");
      if (ms){
        ms.className = "ms " + st;
        ms.innerHTML = healthText(s);
      }
      if (hd) hd.className = "hd " + st;
      onSaveResult(api.toggleSource(key, s.enabled));
      updateStatus();
    });

    M.dragRows(rowsEl, {
      blocked: function(){ return !!store.get().filter.trim(); },
      onDrop: function(key, dropTo){
        var st = store.get();
        var from = st.sources.findIndex(function(s){ return s.key === key; });
        if (from < 0) return;
        var next = st.sources.slice();
        var item = next.splice(from, 1)[0];
        var to = Math.max(0, Math.min(next.length, dropTo));
        next.splice(to, 0, item);
        store.set({sources: next});
        onSaveResult(api.reorderSources(next.map(function(s){ return s.key; })));
      }
    });

    if (mount._docKey) document.removeEventListener("keydown", mount._docKey);
    mount._docKey = function(e){
      if (e.key !== "Escape") return;
      if (!root || !root.isConnected) return;
      if (document.querySelector(".backdrop")){ closeModal(); return; }
      var tag = (e.target && e.target.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      location.hash = "search";
    };
    document.addEventListener("keydown", mount._docKey);

    root.addEventListener("click", function(e){
      if (!e.target.closest(".badlink")) return;
      e.preventDefault();
      showBadModal();
    });

    root.querySelector("#btnClose").onclick = function(){
      location.hash = "search";
    };

    store.subscribe(render);
    api.onLive(reload);
    reload();
  }

  HC.views.sources = {mount: mount};
})();
