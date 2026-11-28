(function(){
  var HC = window.HC || (window.HC = {});
  var esc = HC.esc;
  var CJK_RE = /[\u3400-\u9fff\uf900-\ufaff]/;
  var MOD_WEIGHT = {QUALITY: 0.35, CODEC: 0.25, YEAR: 0.15, SEASON: 0.45};
  var SOFT_WEIGHT = 0.2;

  function fmtCount(n){
    if (n === null || n === undefined) return "—";
    n = Number(n) || 0;
    if (n < 1000) return String(n);
    if (n < 1000000) return (n / 1000).toFixed(1).replace(".0", "") + "k";
    return (n / 1000000).toFixed(1).replace(".0", "") + "M";
  }

  function tier(n){
    if (n === null || n === undefined) return "na";
    n = Number(n) || 0;
    return n >= 1000 ? "hi" : (n >= 100 ? "mid" : "lo");
  }

  function pad(i){
    return (i + 1 < 10 ? "0" : "") + (i + 1);
  }

  function normText(s){
    return String(s || "").normalize("NFKC").toLowerCase()
      .replace(/[_+,/|]+/g, " ").replace(/\s+/g, " ").trim();
  }

  function bigramsOf(s){
    var t = String(s || "").replace(/\s+/g, "");
    if (t.length < 2) return t ? [t] : [];
    var out = [], i, g;
    for (i = 0; i < t.length - 1; i++){
      g = t.substr(i, 2);
      if (out.indexOf(g) < 0) out.push(g);
    }
    return out;
  }

  function hasWordEdge(text, word){
    var i = text.indexOf(word);
    if (i < 0) return false;
    var before = i > 0 ? text.charAt(i - 1) : " ";
    var after = text.charAt(i + word.length) || " ";
    return !/[a-z0-9]/.test(before) && !/[a-z0-9]/.test(after);
  }

  function formsHit(forms, title, files){
    for (var i = 0; i < forms.length; i++){
      var f = forms[i];
      if (!f) continue;
      if (hasWordEdge(title, f)) return true;
      if (files && files.indexOf(f) >= 0) return true;
    }
    return false;
  }

  function tokenHit(tk, title, files){
    if (!tk) return 0;
    if (title.indexOf(tk) >= 0) return 1;
    if (files && files.indexOf(tk) >= 0) return 0.8;
    if (!CJK_RE.test(tk)) return 0;
    var grams = bigramsOf(tk);
    if (!grams.length) return 0;
    var hit = 0;
    for (var i = 0; i < grams.length; i++){
      if (title.indexOf(grams[i]) >= 0) hit++;
      else if (files && files.indexOf(grams[i]) >= 0) hit += 0.5;
    }
    return hit / grams.length;
  }

  function filesOf(st, it){
    if (it.files && it.files.length) return it.files;
    return (st.filesCache && st.filesCache[it.hash]) || [];
  }

  function fileNames(st, it){
    return (filesOf(st, it) || []).map(function(f){ return (f.n || "").toLowerCase(); }).join("\n");
  }

  function fileReveals(st, it){
    if (!st.qtokens.length) return false;
    var files = filesOf(st, it);
    if (!files.length) return false;
    var fns = fileNames(st, it);
    var title = (it.title || "").toLowerCase();
    for (var i = 0; i < st.qtokens.length; i++){
      var tk = st.qtokens[i];
      if (fns.indexOf(tk) >= 0 && title.indexOf(tk) < 0) return true;
    }
    return false;
  }

  function titleMiss(st, it){
    var title = (it.title || "").toLowerCase();
    var miss = 0;
    for (var i = 0; i < st.qtokens.length; i++){
      if (title.indexOf(st.qtokens[i]) < 0) miss++;
    }
    return miss;
  }

  function neutralSeed(st){
    var nums = [], i, s;
    for (i = 0; i < st.items.length; i++){
      s = st.items[i].seeders;
      if (typeof s === "number") nums.push(s);
    }
    if (!nums.length) return 0;
    nums.sort(function(a, b){ return a - b; });
    return nums[Math.floor(nums.length / 2)];
  }

  function heatOf(it, neutral){
    var s = typeof it.seeders === "number" ? it.seeders : neutral;
    var l = typeof it.leechers === "number" ? it.leechers : 0;
    return Math.min(Math.log(s + 1) * 6, 40) + Math.min(Math.log(l + 1) * 2, 10);
  }

  function relevance(st, it, neutral){
    var title = normText(it.title);
    var files = normText(fileNames(st, it));
    var heat = heatOf(it, neutral);
    var p = st.parsed;

    if (!p) return heat;

    var rel = 0, i, sum;

    if (p.subject.length){
      sum = 0;
      for (i = 0; i < p.subject.length; i++){
        sum += tokenHit(p.subject[i], title, files);
      }
      rel += sum / p.subject.length;
    }

    for (i = 0; i < p.mods.length; i++){
      var mod = p.mods[i];
      if (formsHit(mod.forms || [], title, files)){
        rel += MOD_WEIGHT[mod.role] || 0.25;
      }
    }

    for (i = 0; i < p.soft.length; i++){
      if (formsHit(p.soft[i].forms || [], title, files)) rel += SOFT_WEIGHT;
    }

    var relMax = 1 + (p.mods.length ? 1.2 : 0) + p.soft.length * SOFT_WEIGHT;
    var relPart = relMax ? rel / relMax : 0;

    return !p.subject.length ? 50 * relPart + 50 * (heat / 50)
                             : 70 * relPart + 30 * (heat / 50);
  }

  function matchText(st, it){
    return normText(it.title) + "\n" + normText(fileNames(st, it));
  }

  function contentMiss(st, it){
    var p = st.parsed;
    var text = matchText(st, it);
    var groups = 0, miss = 0, i;
    if (p){
      for (i = 0; i < p.subject.length; i++){
        groups++;
        if (tokenHit(p.subject[i], text, "") < 0.5) miss++;
      }
      for (i = 0; i < p.soft.length; i++){
        groups++;
        if (!formsHit(p.soft[i].forms || [], text, "")) miss++;
      }
    }
    if (!groups){
      for (i = 0; i < st.qtokens.length; i++){
        groups++;
        if (text.indexOf(normText(st.qtokens[i])) < 0) miss++;
      }
    }
    return groups ? miss : 0;
  }

  function codeQueryOf(st){
    if (st.qtokens.length !== 1) return null;
    var m = /^([a-z]{2,12})[-_ ]?([0-9]{2,5})$/.exec(normText(st.qtokens[0]));
    if (!m) return null;
    return { letters: m[1], digits: m[2] };
  }

  function codeTier(st, it, code){
    var title = normText(it.title);
    var files = normText(fileNames(st, it));
    var compact = code.letters + code.digits;
    if (title.replace(/[\s_-]+/g, "").indexOf(compact) >= 0
        || files.replace(/[\s_-]+/g, "").indexOf(compact) >= 0) return 0;
    var text = title + "\n" + files;
    var hasLetters = text.indexOf(code.letters) >= 0;
    var hasDigits = text.indexOf(code.digits) >= 0;
    if (hasLetters && hasDigits) return 1;
    if (hasLetters) return 2;
    if (hasDigits) return 3;
    return 4;
  }

  function computeVisible(st){
    var baseItems = st.items;
    if (st.filterSource){
      baseItems = baseItems.filter(function(it){
        return it.sources && it.sources.indexOf(st.filterSource) >= 0;
      });
    }
    if (!st.field){
      if ((st.busy && !st.settled) || !st.qtokens.length) return baseItems;
      var neutral = neutralSeed(st);
      var code = codeQueryOf(st);
      var scored = baseItems.map(function(it){
        return {
          it: it,
          m: contentMiss(st, it),
          r: relevance(st, it, neutral),
          t: code ? codeTier(st, it, code) : -1
        };
      });
      scored.sort(function(a, b){
        if (a.t !== b.t) return a.t - b.t;
        return a.m !== b.m ? a.m - b.m : b.r - a.r;
      });
      return scored.map(function(s){ return s.it; });
    }
    var neutral = neutralSeed(st);
    var rows = baseItems.map(function(it){
      return { it: it, m: contentMiss(st, it) };
    });
    rows.sort(function(a, b){
      if (st.field !== "added" && a.m !== b.m) return a.m - b.m;
      var x = typeof a.it[st.field] === "number" ? a.it[st.field] : neutral;
      var y = typeof b.it[st.field] === "number" ? b.it[st.field] : neutral;
      return (st.desc ? y - x : x - y) || a.m - b.m;
    });
    return rows.map(function(r){ return r.it; });
  }

  function reEscape(t){
    return t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function buildHlRe(qtokens){
    return qtokens && qtokens.length
      ? new RegExp(qtokens.slice().sort(function(a, b){ return b.length - a.length; })
          .map(reEscape).join("|"), "gi")
      : null;
  }

  function hlTitle(raw, re){
    var text = String(raw === undefined || raw === null ? "" : raw);
    if (!re) return esc(text);
    re.lastIndex = 0;
    var out = "", last = 0, m;
    while ((m = re.exec(text)) !== null){
      if (!m[0].length){ re.lastIndex += 1; continue; }
      out += esc(text.slice(last, m.index)) +
        '<mark class="hl">' + esc(m[0]) + '</mark>';
      last = m.index + m[0].length;
    }
    return last ? out + esc(text.slice(last)) : esc(text);
  }

  HC.searchRank = {
    fmtCount: fmtCount,
    tier: tier,
    pad: pad,
    filesOf: filesOf,
    fileNames: fileNames,
    fileReveals: fileReveals,
    titleMiss: titleMiss,
    computeVisible: computeVisible,
    buildHlRe: buildHlRe,
    hlTitle: hlTitle
  };
})();
