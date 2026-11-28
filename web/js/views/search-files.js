(function(){
  var HC = window.HC || (window.HC = {});
  var esc = HC.esc;
  var AUTO_EARLY = 6;
  var AUTO_TOTAL = 18;

  HC.createSearchFiles = function(opts){
    var st = opts.st;
    var rowsEl = null;
    var autoFiles = true;
    var fetchQ = [];
    var fetchActive = 0;

    function fpanelInner(it){
      var files = (it.files && it.files.length) ? it.files : st.filesCache[it.hash];
      if (files && files.length){
        return files.map(function(f){
          return '<div class="fline"><span class="fname">' + HC.searchRank.hlTitle(f.n, st.hlRe) +
            '</span><span class="fsize">' + esc(f.s || "") + '</span></div>';
        }).join("");
      }
      if (st.filesLoading[it.hash]) return '<div class="fline muted">加载中…</div>';
      if (st.filesErr[it.hash]) return '<div class="fline muted">' + esc(st.filesErr[it.hash]) + '</div>';
      return "";
    }

    function loadFiles(h, cb, quiet){
      if (st.filesCache[h] || st.filesLoading[h] || st.filesErr[h]){ if (cb) cb(); return; }
      var it = opts.itemByHash(h);
      if (!it || !it.fetch || !it.fetch.url){ if (cb) cb(); return; }
      st.filesLoading[h] = true;
      if (st.open[h]) renderPanels();
      HC.api.torrentFiles({url: it.fetch.url}).then(function(res){
        delete st.filesLoading[h];
        if (res && res.ok && res.files && res.files.length){
          st.filesCache[h] = res.files;
        }
        else if (!quiet) st.filesErr[h] = (res && res.error) || "获取文件清单失败";
        if (st.open[h]) renderPanels();
        if (cb) cb();
      }, function(){
        delete st.filesLoading[h];
        if (!quiet) st.filesErr[h] = "获取文件清单失败";
        if (st.open[h]) renderPanels();
        if (cb) cb();
      });
    }

    function pumpFetch(){
      if (fetchActive >= 3 || !fetchQ.length) return;
      var job = fetchQ.shift();
      if (st.filesCache[job.h] || st.filesLoading[job.h] || st.filesErr[job.h]){
        pumpFetch();
        return;
      }
      fetchActive++;
      loadFiles(job.h, function(){
        if (job.cb) job.cb();
        setTimeout(function(){
          fetchActive--;
          pumpFetch();
        }, 400);
      }, true);
    }

    function queueLoad(h, cb, urgent){
      var job = {h: h, cb: cb || null};
      if (urgent) fetchQ.unshift(job);
      else fetchQ.push(job);
      pumpFetch();
    }

    function autoExpand(total, urgent, only){
      if (!st.qtokens.length) return;
      if (!autoFiles) return;
      var rank = HC.searchRank;
      var pending = [];
      (only && only.length ? only : opts.getVisible()).forEach(function(it){
        var h = it.hash;
        if (st.userShut[h]) return;
        if (!rank.titleMiss(st, it)) return;
        if (rank.filesOf(st, it).length){
          if (rank.fileReveals(st, it)) st.open[h] = true;
          return;
        }
        if (!it.fetch || !it.fetch.url) return;
        if (st.filesLoading[h] || st.filesErr[h] || st.autoTried[h]) return;
        pending.push(it);
      });
      pending.sort(function(a, b){ return rank.titleMiss(st, b) - rank.titleMiss(st, a); });
      for (var i = 0; i < pending.length && st.autoBudget < total; i++){
        (function(it){
          var h = it.hash;
          st.autoBudget++;
          st.autoTried[h] = true;
          queueLoad(h, function(){
            if (st.userShut[h] || st.open[h]) return;
            var cur = opts.itemByHash(h);
            if (cur && rank.fileReveals(st, cur)){
              st.open[h] = true;
              renderPanels();
            }
          }, urgent);
        })(pending[i]);
      }
      renderPanels();
    }

    function renderPanels(){
      if (!rowsEl || !rowsEl.isConnected) return;
      var openKeys = Object.keys(st.open);
      if (!openKeys.length){
        [].slice.call(rowsEl.querySelectorAll(".fpanel")).forEach(function(p){ p.remove(); });
        [].slice.call(rowsEl.querySelectorAll(".srow.open")).forEach(function(row){
          row.classList.remove("open");
          var chev = row.querySelector(".fchev.on");
          if (chev) chev.classList.remove("on");
        });
        return;
      }
      var keep = {};
      openKeys.forEach(function(h){
        var safeH = window.CSS && CSS.escape ? CSS.escape(h) : h;
        var row = rowsEl.querySelector('.srow[data-hash="' + safeH + '"]');
        var it = opts.itemByHash(h);
        var lazy = it && it.fetch && it.fetch.url;
        var has = it && ((it.files && it.files.length) || lazy);
        if (!row || !it || !has){
          delete st.open[h];
          return;
        }
        keep[h] = true;
        var next = row.nextElementSibling;
        var p = next && next.classList.contains("fpanel") &&
          next.dataset.hash === h ? next : null;
        var html = fpanelInner(it);
        if (!p){
          p = document.createElement("div");
          p.className = "fpanel";
          p.dataset.hash = h;
          p.innerHTML = html;
          row.parentNode.insertBefore(p, row.nextSibling);
        } else if (p.innerHTML !== html){
          p.innerHTML = html;
        }
        row.classList.add("open");
        var chev = row.querySelector(".fchev");
        if (chev) chev.classList.add("on");
        loadFiles(h, null);
      });
      [].slice.call(rowsEl.querySelectorAll(".fpanel")).forEach(function(p){
        if (!keep[p.dataset.hash]) p.remove();
      });
      [].slice.call(rowsEl.querySelectorAll(".srow.open")).forEach(function(row){
        if (keep[row.dataset.hash]) return;
        row.classList.remove("open");
        var chev = row.querySelector(".fchev.on");
        if (chev) chev.classList.remove("on");
      });
    }

    return {
      AUTO_EARLY: AUTO_EARLY,
      AUTO_TOTAL: AUTO_TOTAL,
      attach: function(el){ rowsEl = el; },
      setAutoFiles: function(on){ autoFiles = !!on; },
      reset: function(){ fetchQ = []; },
      autoExpand: autoExpand,
      renderPanels: renderPanels
    };
  };
})();
