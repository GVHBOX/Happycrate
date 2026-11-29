(function(){
  var HC = window.HC || (window.HC = {});
  var esc = HC.esc;
  var DONE_STATE = {ok:1, err:1, empty:1, cancel:1, warn:1, skip:1};
  var SOURCE_BASE_TYPICAL = {
    apibay: 2000, nyaa: 4000, sukebei: 6000, dmhy: 7000, mikan: 10000,
    bitsearch: 14000, xccl263: 14000, javbus: 16000, javdb: 18000,
    knaben: 18000, eztv: 20000, tpb: 25000
  };

  HC.createSearchProgress = function(st){
    var progEl = null;
    var stripEl = null;
    var dlRaf = 0;
    var histDirty = false;
    var sourceHist = {};
    try {
      var savedHist = localStorage.getItem("hc_source_hist");
      if (savedHist) sourceHist = JSON.parse(savedHist) || {};
    } catch(e){}

    function flushHist(){
      if (!histDirty) return;
      histDirty = false;
      try { localStorage.setItem("hc_source_hist", JSON.stringify(sourceHist)); } catch(e){}
    }

    function stripLabel(ss){
      if (ss.state === "ok") return "<b>" + esc(ss.count) + "</b> 条" +
        (ss.fuzzy ? ' · <span class="fuzzy">未使用关键词</span>' : "") +
        (ss.cached ? " · 缓存" : "");
      if (ss.state === "empty") return "无结果";
      if (ss.state === "err") return esc(ss.err || "失败");
      if (ss.state === "warn"){
        if (!ss.count) return esc(ss.err || "提示");
        return "<b>" + esc(ss.count) + "</b> 条" + (ss.err ? " · " + esc(ss.err) : "");
      }
      if (ss.state === "skip") return "已跳过";
      if (ss.state === "cancel") return "已取消";
      return ss.startedAt ? "进行中" : "排队";
    }

    function secs(ms){
      if (!ms || ms < 0) return "";
      return (ms / 1000).toFixed(1) + "s";
    }

    function challengeLabel(key, ss){
      var name = st.names[key] || key;
      var left = ss.deadlineAt ? Math.max(0, Math.ceil((ss.deadlineAt - performance.now()) / 1000)) : 0;
      var time = left > 0 ? ' <span class="ela">' + left + "s</span>" : "";
      return esc(name) + ' · 待验证' + time +
        '<span class="stile-x" data-skip="' + esc(key) + '" title="跳过">×</span>';
    }

    function runningLabel(ss){
      var out = esc(ss.name || "");
      var used = ss.startedAt ? (performance.now() - ss.startedAt) : 0;
      var typ = ss.typical || 0;
      out += ' <span class="ela">' + secs(used) + "</span>";
      if (typ > 0 && used < typ){
        out += ' <span class="eta">/ 约 ' + secs(typ) + "</span>";
      }
      return out;
    }

    function tileFor(k){
      var el = stripEl.querySelector('.stile[data-key="' + k + '"]');
      if (el) return el;
      el = document.createElement("span");
      el.dataset.key = k;
      el.innerHTML = '<i class="sdot"></i><span class="stitle"></span>' +
        '<span class="track"><span class="fill"></span></span><span class="wipe"></span>';
      return el;
    }

    function flashTile(el){
      el.classList.remove("flash");
      void el.offsetWidth;
      el.classList.add("flash");
      setTimeout(function(){ el.classList.remove("flash"); }, 440);
    }

    function paintStrip(){
      if (!stripEl) return;
      if (!st.busy && !st.searched){
        stripEl.hidden = true;
        return;
      }
      var order = st.srcList.map(function(s){ return s.key; });
      Object.keys(st.strip).forEach(function(k){
        if (order.indexOf(k) < 0) order.push(k);
      });
      if (!order.length){
        stripEl.hidden = true;
        return;
      }
      stripEl.hidden = false;

      var done = 0;
      var seen = {};
      order.forEach(function(k, i){
        var ss = st.strip[k] || {state:"pending"};
        var settled = !!DONE_STATE[ss.state];
        if (settled) done++;
        seen[k] = 1;

        var el = tileFor(k);
        var isChal = ss.state === "challenge";
        var busy = ss.state === "pending" && !!ss.startedAt;
        var cls = isChal ? ("challenge" + (ss.opened ? " opened" : ""))
          : (busy ? "running" : (settled ? ss.state + " settled" : ss.state));
        if (settled){
          if (ss.count > 0) cls += " has-items";
          else cls += " zero-items";
        }
        if (st.filterSource && !isChal){
          if (k === st.filterSource) cls += " filter-active";
          else cls += " filter-dim";
        }
        var prevState = el.dataset.ss || "";
        if (el.dataset.st !== cls) el.className = "stile " + cls;
        if (settled && !DONE_STATE[prevState]) flashTile(el);
        el.dataset.st = cls;
        el.dataset.ss = ss.state;
        var name = st.names[k] || k;
        var text = isChal
          ? challengeLabel(k, ss)
          : (busy
            ? runningLabel({name:name, startedAt:ss.startedAt, typical:ss.typical})
            : esc(name) + " · " + (ss.count > 0 ? "<b>" + stripLabel(ss) + "</b>" : stripLabel(ss)));
        var title = el.querySelector(".stitle");
        if (title && title.innerHTML !== text) title.innerHTML = text;
        var fill = el.querySelector(".track .fill");
        if (fill){
          if (settled) fill.style.width = "100%";
          else if (!busy) fill.style.width = "0%";
        }
        var at = stripEl.children[i];
        if (at !== el) stripEl.insertBefore(el, at || null);
      });

      [].slice.call(stripEl.querySelectorAll(".stile")).forEach(function(el){
        if (!seen[el.dataset.key]) el.remove();
      });

      var total = st.total || order.length;
      var cnt = stripEl.querySelector(".scount");
      if (!cnt){
        cnt = document.createElement("span");
        cnt.className = "scount";
        stripEl.appendChild(cnt);
      }
      var ctext = "<b>" + done + "</b> / " + total + " 完成";
      if (cnt.innerHTML !== ctext) cnt.innerHTML = ctext;
    }

    function setProgress(){
      if (!progEl || !st.total) return;
      progEl.style.setProperty("--p", String(Math.min(1, st.done / st.total)));
    }

    function styleClass(){
      return st.progStyle === "flow" ? "style-flow" : "style-seg";
    }

    function buildProg(){
      if (!progEl) return;
      progEl.className = "progress " + styleClass();
      progEl.innerHTML = "";
      var track = document.createElement("div");
      track.className = "track";
      progEl.appendChild(track);
      if (st.progStyle !== "flow"){
        var order = st.segOrder && st.segOrder.length ? st.segOrder :
          (st.srcList && st.srcList.length ? st.srcList.map(function(s){ return s.key; }) : []);
        if (!order.length){
          for (var k = 0; k < 9; k++) order.push("src_" + k);
        }
        order.forEach(function(key, i){
          var seg = document.createElement("div");
          seg.className = "pseg";
          seg.dataset.key = key;
          seg.style.animationDelay = (i * 0.08) + "s";
          var sub = document.createElement("div");
          sub.className = "sub-fill";
          sub.style.width = "0%";
          sub.style.opacity = "0";
          seg.appendChild(sub);
          track.appendChild(seg);
        });
      } else {
        var fill = document.createElement("div");
        fill.className = "fill";
        fill.innerHTML = '<div class="tex"></div>';
        track.appendChild(fill);
      }
      if (st.progLineOn && st.deadline > 0){
        var dl = document.createElement("div");
        dl.className = "deadline";
        progEl.appendChild(dl);
      }
    }

    function recedeProg(celebrate){
      if (!progEl) return;
      if (dlRaf){ cancelAnimationFrame(dlRaf); dlRaf = 0; }
      var gen = st.progGen;
      var isSeg = st.progStyle !== "flow";
      if (celebrate){
        if (isSeg){
          [].slice.call(progEl.querySelectorAll(".pseg")).forEach(function(seg){
            seg.className = "pseg on";
            var sub = seg.querySelector(".sub-fill");
            if (sub){
              sub.style.width = "100%";
              sub.style.opacity = "1";
            }
          });
        } else {
          progEl.classList.remove("slow");
          progEl.style.setProperty("--p", "1");
        }
      } else {
        var dlNow = progEl.querySelector(".deadline");
        if (dlNow) dlNow.classList.remove("show", "passed");
      }
      var hold = celebrate ? 280 : 60;
      setTimeout(function(){
        if (!progEl || gen !== st.progGen) return;
        var dl = progEl.querySelector(".deadline");
        if (dl) dl.classList.remove("show", "passed");
        progEl.classList.add("receding");
        setTimeout(function(){
          if (!progEl || gen !== st.progGen) return;
          progEl.classList.remove("receding", "slow");
          progEl.querySelectorAll(".pseg").forEach(function(seg){
            seg.className = "pseg";
            var sub = seg.querySelector(".sub-fill");
            if (sub){
              sub.style.width = "0%";
              sub.style.opacity = "0";
            }
          });
          progEl.style.setProperty("--p", "0");
        }, 360);
      }, hold);
    }

    function paintClock(){
      if (!progEl) return;
      var clk = progEl.parentNode && progEl.parentNode.querySelector(".progclock");
      if (clk){
        var txt = ((performance.now() - st.t0) / 1000).toFixed(1) + "s";
        if (clk.textContent !== txt) clk.textContent = txt;
      }
    }

    function paintRunning(){
      if (!stripEl) return;
      var now = performance.now();
      [].slice.call(stripEl.querySelectorAll(".stile.challenge")).forEach(function(el){
        var ss = st.strip[el.dataset.key];
        if (!ss || ss.state !== "challenge") return;
        var title = el.querySelector(".stitle");
        var text = challengeLabel(el.dataset.key, ss);
        if (title && title.innerHTML !== text) title.innerHTML = text;
      });
      [].slice.call(stripEl.querySelectorAll(".stile.running")).forEach(function(el){
        var ss = st.strip[el.dataset.key];
        if (!ss || ss.state !== "pending" || !ss.startedAt) return;
        var title = el.querySelector(".stitle");
        var text = runningLabel({
          name: st.names[el.dataset.key] || el.dataset.key,
          startedAt: ss.startedAt, typical: ss.typical,
        });
        if (title && title.innerHTML !== text) title.innerHTML = text;
        var fill = el.querySelector(".track .fill");
        if (fill){
          var used = now - ss.startedAt;
          var typ = ss.typical || SOURCE_BASE_TYPICAL[el.dataset.key] || 10000;
          var ratio = typ > 0 ? Math.min(0.985, used / typ) : 0;
          fill.style.width = (ratio * 100).toFixed(1) + "%";
          if (progEl && st.progStyle !== "flow"){
            var seg = progEl.querySelector('.pseg[data-key="' + el.dataset.key + '"]');
            if (seg && !seg.classList.contains("on") && !seg.classList.contains("err")){
              var psub = seg.querySelector(".sub-fill");
              if (psub){
                psub.style.width = (ratio * 100).toFixed(1) + "%";
                psub.style.opacity = ratio > 0 ? "1" : "0";
              }
              if (used > typ && !seg.classList.contains("warned")){
                seg.classList.add("warned");
              }
            }
          }
        }
      });
    }

    function dlLoop(){
      if (!st.busy || !progEl){ dlRaf = 0; return; }
      var elapsed = (performance.now() - st.t0) / 1000;
      var dl = st.progStyle === "segment" ? progEl.querySelector(".deadline") : null;
      if (dl && st.deadline > 0){
        var ratio = Math.min(1, elapsed / (st.deadline / 1000));
        dl.style.left = (ratio * 100) + "%";
        dl.classList.add("show");
        dl.classList.toggle("passed", ratio >= 1);
      }
      if (st.progStyle === "flow"){
        progEl.classList.toggle("slow", st.deadline > 0 &&
          elapsed > st.deadline / 1000 && st.done < st.total);
      }
      paintClock();
      paintRunning();
      dlRaf = requestAnimationFrame(dlLoop);
    }

    function start(){
      st.t0 = performance.now();
      st.srcList.forEach(function(s){
        st.strip[s.key] = {
          state: "pending",
          startedAt: st.t0,
          typical: sourceHist[s.key] || SOURCE_BASE_TYPICAL[s.key] || 10000
        };
      });
      st.segOrder = st.srcList.map(function(s){ return s.key; });
      if (!st.segOrder.length) st.segOrder = Object.keys(st.strip);
      var dlMs = HC.settings ? parseInt(HC.settings.soft_deadline_ms, 10) : NaN;
      st.deadline = isNaN(dlMs) ? 3000 : dlMs;
      st.progGen = (st.progGen || 0) + 1;
      buildProg();
      if (progEl){
        progEl.classList.add("on", "wait");
        progEl.style.setProperty("--p", "0");
      }
      if (!dlRaf) dlRaf = requestAnimationFrame(dlLoop);
    }

    function stop(celebrate){
      if (!progEl) return;
      progEl.classList.remove("on");
      progEl.classList.remove("wait");
      if (celebrate === true) st.tEnd = performance.now();
      recedeProg(celebrate === true);
    }

    function onSourceStart(d){
      var one = st.strip[d.key];
      if (!one || one.state !== "pending") return;
      if (!one.startedAt) one.startedAt = performance.now();
      one.typical = sourceHist[d.key] || Number(d.typical_ms) || SOURCE_BASE_TYPICAL[d.key] || 2000;
      paintStrip();
    }

    function onSourceFinish(d){
      var one = st.strip[d.key];
      var actualMs = performance.now() - (one && one.startedAt ? one.startedAt : st.t0);
      if (actualMs > 80){
        sourceHist[d.key] = sourceHist[d.key] ? Math.round(sourceHist[d.key] * 0.4 + actualMs * 0.6) : Math.round(actualMs);
        histDirty = true;
      }
      if (progEl) progEl.classList.remove("wait");
      var segRed = d.state === "err" || (!d.state && d.err && d.outcome !== "empty");
      var seg = progEl && progEl.querySelector('.pseg[data-key="' + d.key + '"]');
      if (seg){
        seg.className = "pseg" + (segRed ? " err" : " on");
        var psub = seg.querySelector(".sub-fill");
        if (psub) psub.style.width = "100%";
      }
      setProgress();
    }

    function onChallenge(d){
      if (!d || !d.key) return;
      var k = d.key;
      var prev = st.strip[k] || {};
      var seg = progEl && progEl.querySelector('.pseg[data-key="' + k + '"]');
      if (d.state === "pending" || d.state === "open"){
        var waitMs = Number(d.wait_ms) || (d.state === "open" ? 120000 : 60000);
        st.strip[k] = {
          state: "challenge",
          startedAt: prev.startedAt || st.t0 || performance.now(),
          typical: prev.typical || sourceHist[k] || SOURCE_BASE_TYPICAL[k] || 10000,
          deadlineAt: performance.now() + waitMs,
          opened: d.state === "open" || !!prev.opened
        };
        if (progEl) progEl.classList.remove("wait");
        if (seg && !seg.classList.contains("on") && !seg.classList.contains("err")){
          seg.className = "pseg challenge";
        }
        paintStrip();
      } else if (d.state === "passed"){
        if (prev.state === "challenge"){
          st.strip[k] = {
            state: "pending",
            startedAt: performance.now(),
            typical: prev.typical || sourceHist[k] || SOURCE_BASE_TYPICAL[k] || 10000
          };
          if (seg && seg.classList.contains("challenge")){
            seg.className = "pseg running";
          }
          paintStrip();
        }
      }
    }

    function restore(){
      if (!progEl) return;
      if (st.busy){
        [].slice.call(progEl.querySelectorAll(".pseg")).forEach(function(seg){
          var ss = st.strip[seg.dataset.key];
          if (!ss) return;
          if (ss.state === "err"){
            seg.className = "pseg err";
          } else if (ss.state === "challenge"){
            seg.className = "pseg challenge";
          } else if (ss.state && ss.state !== "pending" && ss.state !== "cancel" && ss.state !== "skip"){
            seg.className = "pseg on";
          } else if (ss.state === "pending" && ss.startedAt){
            seg.classList.add("running");
          }
        });
        progEl.classList.add("on");
      } else {
        [].slice.call(progEl.querySelectorAll(".pseg")).forEach(function(seg){
          var ss = st.strip[seg.dataset.key];
          if (!ss) return;
          if (ss.state === "err"){
            seg.className = "pseg err";
          } else if (ss.state && ss.state !== "pending" && ss.state !== "cancel" && ss.state !== "skip"){
            seg.className = "pseg on";
          }
        });
        if (st.tEnd){
          var clk = progEl.parentNode && progEl.parentNode.querySelector(".progclock");
          if (clk){
            clk.textContent = ((st.tEnd - st.t0) / 1000).toFixed(1) + "s";
          }
        }
      }
    }

    return {
      attach: function(pEl, sEl){
        progEl = pEl;
        stripEl = sEl;
      },
      flushHist: flushHist,
      paintStrip: paintStrip,
      setProgress: setProgress,
      build: buildProg,
      start: start,
      stop: stop,
      onSourceStart: onSourceStart,
      onSourceFinish: onSourceFinish,
      onChallenge: onChallenge,
      restore: restore
    };
  };
})();
