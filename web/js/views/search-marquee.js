(function(){
  var HC = window.HC || (window.HC = {});

  HC.createMarquee = function(opts){
    var st = opts.st;
    var rowsEl = null;
    var marquee = null;
    var justMarqueed = false;
    var autoT = null;

    function stopAuto(){
      if (autoT){
        clearInterval(autoT);
        autoT = null;
      }
    }

    function startAuto(){
      stopAuto();
      autoT = setInterval(function(){
        if (!marquee || !marquee.active || !rowsEl || !rowsEl.isConnected){
          stopAuto();
          return;
        }
        var rect = marquee.rect;
        var edge = 24;
        var dir = 0;
        if (marquee.y < rect.top + edge) dir = -1;
        else if (marquee.y > rect.bottom - edge) dir = 1;
        if (dir){
          rowsEl.scrollTop += dir * 12;
          paintMarquee();
        }
      }, 16);
    }

    function collectSpans(rect, sx, sy){
      return [].slice.call(rowsEl.querySelectorAll(".srow")).map(function(row){
        var rc = row.getBoundingClientRect();
        return {
          h: row.dataset.hash, el: row,
          l: rc.left - rect.left + sx, r: rc.right - rect.left + sx,
          t: rc.top - rect.top + sy, b: rc.bottom - rect.top + sy
        };
      });
    }

    function paintMarquee(){
      var rect = marquee.rect;
      var sx = rowsEl.scrollLeft, sy = rowsEl.scrollTop;
      var cx = marquee.x - rect.left + sx, cy = marquee.y - rect.top + sy;
      var l = Math.min(marquee.cx0, cx), t = Math.min(marquee.cy0, cy);
      var r = Math.max(marquee.cx0, cx), b = Math.max(marquee.cy0, cy);
      marquee.el.style.left = l + "px";
      marquee.el.style.top = t + "px";
      marquee.el.style.width = (r - l) + "px";
      marquee.el.style.height = (b - t) + "px";
      marquee.spans.forEach(function(sp){
        var hit = sp.l < r && sp.r > l && sp.t < b && sp.b > t;
        if (hit === !!st.sel[sp.h]) return;
        if (hit) st.sel[sp.h] = true;
        else delete st.sel[sp.h];
        if (sp.el) sp.el.classList.toggle("sel", hit);
      });
      opts.syncSelbar();
    }

    function endMarquee(e){
      if (!marquee || e.pointerId !== marquee.id) return;
      var m = marquee;
      marquee = null;
      if (rowsEl) rowsEl.classList.remove("mq-ing");
      stopAuto();
      if (m.el) m.el.remove();
      if (m.active){
        justMarqueed = true;
        st.anchor = "";
        opts.updateSelUI();
      }
    }

    function bind(el){
      stopAuto();
      marquee = null;
      justMarqueed = false;
      rowsEl = el;
      if (!rowsEl) return;

      rowsEl.addEventListener("pointerdown", function(e){
        if (e.button !== 0) return;
        justMarqueed = false;
        if (e.shiftKey || e.ctrlKey || e.metaKey) return;
        if (e.target.closest(".fpanel, .fchev, .srow.text-mode .c-title, button, a, input, textarea")) return;
        var rect = rowsEl.getBoundingClientRect();
        if (e.clientX > rect.right - (rowsEl.offsetWidth - rowsEl.clientWidth)) return;
        rowsEl.classList.add("mq-ing");
        marquee = {
          id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY,
          cx0: e.clientX - rect.left + rowsEl.scrollLeft,
          cy0: e.clientY - rect.top + rowsEl.scrollTop,
          rect: rect, spans: null, visList: null, active: false, el: null
        };
      });

      rowsEl.addEventListener("pointermove", function(e){
        if (!marquee || e.pointerId !== marquee.id) return;
        marquee.x = e.clientX;
        marquee.y = e.clientY;
        var dx = e.clientX - marquee.x0, dy = e.clientY - marquee.y0;
        if (!marquee.active){
          if (Math.abs(dx) < 4 && Math.abs(dy) < 4) return;
          marquee.active = true;
          try{ rowsEl.setPointerCapture(e.pointerId); }catch(err){}
          var elBox = document.createElement("div");
          elBox.className = "marquee";
          rowsEl.appendChild(elBox);
          marquee.el = elBox;
          st.sel = {};
          marquee.visList = opts.getVisible();
          marquee.spans = collectSpans(marquee.rect, rowsEl.scrollLeft, rowsEl.scrollTop);
          startAuto();
        }
        paintMarquee();
      });

      rowsEl.addEventListener("pointerup", endMarquee);
      rowsEl.addEventListener("pointercancel", endMarquee);
    }

    return {
      bind: bind,
      visList: function(){
        return marquee && marquee.active && marquee.visList ? marquee.visList : null;
      },
      refresh: function(){
        if (marquee && marquee.active && rowsEl){
          marquee.spans = collectSpans(marquee.rect, rowsEl.scrollLeft, rowsEl.scrollTop);
          paintMarquee();
        }
      },
      consumeJustMarqueed: function(){
        if (!justMarqueed) return false;
        justMarqueed = false;
        return true;
      }
    };
  };
})();
