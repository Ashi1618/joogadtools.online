/* JoogadTools 1.0.0 */
/* Hindi font conversion: Kruti Dev and Shree-Lipi to Unicode, Unicode to both, Hinglish to Hindi.
   The tables were read from the glyphs of Kruti Dev 010, SHREE-DEV-0714 and SHREE-DEV7-0709.
   Codes that differ between Shree-Lipi fonts (B3, B6, B9, 2018, 2019, 201A) are never written. */
const Lipi = (() => {
  const H = '\u094d', NUKTA = '\u093c', C = '[\u0915-\u0939]', MARK = '[\u0900-\u0903\u093a-\u093c\u093e-\u094f\u0955-\u0957\u0962\u0963]';
  const pairs = (t, gap = ' ') => Object.fromEntries(t.trim().split(/\s+/).map(p => { const i = p.indexOf('=', 1); return [p.slice(0, i), p.slice(i + 1)]; }));
  const code = t => Object.fromEntries(Object.entries(pairs(t)).map(([k, v]) => [String.fromCodePoint(parseInt(k, 16)), v]));

  /* ---------- Kruti Dev to Unicode ---------- */
  const SOFT = '\ue003', REPH = '\ue002', I = '\ue001', I_R = '\ue006', I_M = '\ue007', I_RM = '\ue008'; // half letter, र् on top, and ि typed before its letter (alone, with र्, with ं, with both)
  const HALF = code('22=ष 27=श 2e=ण 2f=ध 3f=घ 43=ब 44=क 45=म 46=थ 48=भ 49=प 4c=स 4f=व 50=च 52=त 54=ज 55=न 58=ग 59=ल 5b=ख 7b=क्ष ab=त्र b6=फ b8=य ba=ह cb=ध d6=झ d9=त्त dc=श e8=ध f7=झ 178=त्त 2018=ष 2019=ष 201c=श 201d=श 2122=न्न');
  const FULL = code('21=! 23=रु 24=+ 26=- 28=; 29=द्ध 2a=’ 2b=़ 2c=ए 2d=. 3a=रू 3b=य 3c=ढ 3d=त्र 3e=झ 40=/ 41=। 42=ठ 47=ळ 4a=श्र 4b=ज्ञ 4d=ड 4e=छ 51=फ 53=ै 56=ट 57=ॅ 5c=? 5d=, 5e=‘ 5f=ऋ 60=ृ 61=ं 62=इ 63=ब 64=क 65=म 67=ह 68=ी 69=प 6a=र 6b=ा 6c=स 6d=उ 6e=द 6f=व 70=च 71=ु 72=त 73=े 74=ज 75=न 76=अ 77=ू 78=ग 79=ल 7a=्र 7c=द्य 7d=द्व 7e=् 90=भ a1=ँ a2=े a3=ख्र a5=ञ a8=ो a9=ौ aa=्र ae=ो b3=ङ b4=ञ b7=ऽ bb=÷ bc=( bd=) be== bf={ c0=} c1=प्र c3=ई c4=घ c5=ऊ c8=ीं cc=द्द cd=ट्ट ce=ट्ठ cf=ड्ड d1=कृ d2=भ d3=्य d4=ड्ढ d7=× d8=क्र db=• dd=फ्र de=” df=“ e0=ह्न e1=ह्य e2=हृ e3=ह्म e4=क्त e5=० e6=द्र e7=प्र e9=न्न ea=ट्ट eb=ट्ठ ec=ड्ड ed=द्द ee=्य ef=ड्ढ f0=ठ्ठ f1=॰ f3=स्त्र f4=क्क f6=द्भ f8={ f9=द्म 152=० 160=८ 192=१ 2c6=६ 2dc=द्भ 2013=दृ 2014=कृ 201a=ॉ 201e=२ 2020=४ 2021=५ 2022=• 2026=३ 2030=७ 2039=९ 2219=ऽ');
  Object.assign(FULL, {'\u0025': '\ue009', '\u005a': REPH, '\u0066': I, '\u00b1': REPH + 'ं', '\u00c6': I_R, '\u00c7': I_M, '\u00c9': I_RM, '\u00ca': 'ी' + REPH, '\u00da': 'र' + H + '\u200d', '\u00f5': 'ै' + REPH + 'ं', '\u203a': 'ै' + REPH + 'ं', '\u00a7': 'ॄ', '\u00a4': 'ॄ'});
  const CP = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ'; // Windows-1252, codes 80 to 9F
  const fromSymbol = t => t.replace(/[\uf020-\uf0ff]/g, c => { const n = c.charCodeAt(0) & 255; return n > 127 && n < 160 ? CP[n - 128] : String.fromCharCode(n); }).replace(/[\u0080-\u009f]/g, c => c === '\u0090' ? c : CP[c.charCodeAt(0) - 128]);
  const CL = `(?:${C}${NUKTA}?${H}\u200d?)*${C}${NUKTA}?`, VISARGA = /^(?:अत|प्रात|पुन|स्वत|अंतत|अन्तत|क्रमश|मूलत|संभवत|सम्भवत|सामान्यत|विशेषत|मुख्यत|पूर्णत|अंशत|प्राय|वस्तुत|अक्षरश|शब्दश|स्पष्टत|शत|छ|नम|फलत|सामान्यतया|अन्तत|दु|नि)$/;
  function krutiToUnicode(t) {
    let s = ''; for (const c of fromSymbol(t)) s += HALF[c] ? HALF[c] + SOFT : FULL[c] ?? c; return assemble(s); }
  /* Puts the typed pieces into Unicode order. Both old fonts type ि first and र् last. */
  function assemble(s) {
    s = s.replace(new RegExp(`${SOFT}(${NUKTA}?)ा`, 'g'), '$1').replace(new RegExp(SOFT + NUKTA, 'g'), NUKTA + SOFT).replace(new RegExp(SOFT + H + '?', 'g'), H);
    s = s.replace(/इ\ue002/g, 'ई').replace(/([ाॉंँेैुूृ])़/g, '़$1');
    s = s.replace(new RegExp(`([${I}${I_R}${I_M}${I_RM}])(${CL}(?:${H}${C}${NUKTA}?)*)`, 'g'), (_, k, c) => (k === I_R || k === I_RM ? 'र' + H : '') + c + 'ि' + (k === I_M || k === I_RM ? 'ं' : ''));
    s = s.replace(/([ंँ])([\u093e-\u094c\ue002]+)/g, '$2$1').replace(new RegExp(`(${CL}[\u093e-\u094c]*)${REPH}`, 'g'), 'र' + H + '$1').replace(new RegExp(REPH, 'g'), 'र' + H);
    s = s.replace(/([\u093e-\u094c])\ue002/g, '$1').replace(/ा[ॅ]/g, 'ॉ').replace(/ाे/g, 'ो').replace(/ाै/g, 'ौ').replace(/([ुू])([ेै])/g, '$1$2').replace(/अॉ/g, 'ऑ').replace(/अो/g, 'ओ').replace(/अौ/g, 'औ').replace(/अा/g, 'आ').replace(/एे/g, 'ऐ').replace(/एॅ/g, 'ऍ').replace(/([ंँ])\1+/g, '$1').replace(/।।/g, '॥');
    s = s.replace(new RegExp(`[${I}${I_R}${I_M}${I_RM}]`, 'g'), 'ि');
    return s.replace(/([\u0900-\u0963]*)\ue009(?=([\u0904-\u0939])?)/g, (_, w, next) => w + (w && (next || VISARGA.test(w)) ? 'ः' : ':')); // the same key types visarga and colon
  }

  /* ---------- Is this plain text Kruti Dev? Only a guess, used when no font name is known ---------- */
  const set = t => new Set(t.trim().split(/\s+/));
  const K_WORDS = set("dk dh ds gS gSa esa vkSj ls dks fd ;g ;k og us ij Hkh rks gks uk ugha fd;k tks vki eSa ge gh Fkk Fks Fkh dj djuk djrs djrk jgk jgs jgh ,d bl ml bu mu rd lHkh tk x;k x;s dqN fy, fy;s gq, gqvk vius viuk ckn uke dke ns'k Hkkjr esjk vkidk gekjk nks rhu vkt dy fnu ckr yksx ljdkj lekpkj fodkl");
  const E_WORDS = set('the of and a an to in is are was were be been on at by for from with as it its this that these those he she they we you your our his her their i or not no yes if but so do does did has have had will would can could should may must all any some more most new use used please name date page number address phone mobile email form total amount office bank india school college company sir madam dear regards thank thanks from subject about after before between into over under up out who what when where why how which one two three pdf word file online website account application');
  function tokenKind(w) {
    if (/[\u0900-\u097f]/.test(w)) return 'E';
    const t = w.replace(/^[("'‘“]+|[)"'’”.,:;!?]+$/g, ''); if (K_WORDS.has(w) || K_WORDS.has(w.replace(/[A\]\\]+$/, ''))) return 'K'; if (!t || /^[\d\s.,:/%₹$+-]+$/.test(t)) return '?';
    if (E_WORDS.has(t.toLowerCase()) || /@\w+\.|https?:|www\./i.test(w)) return 'E';
    if (/[ñåƒ†‡ˆ‰Š‹ŒÙØÝæçÁÃÅÄ³¥êëìïðôàáâãºíéÌÍÎÏÑÒÓÔÖÈÆÇÉÊ¼½¾¿«¶¸Ë]/.test(w)) return 'K';
    if (/[A-Za-z][;'"`~{}|<>=#[\]^][A-Za-z]/.test(w) && !/^[A-Za-z]+['’](?:s|t|re|ve|ll|d|m)$/i.test(t) || /^[;,][a-zA-Z]/.test(w) || /[a-z][A-Z]/.test(t) && !/^[A-Z]?[a-z]+(?:[A-Z][a-z]{2,})+$/.test(t)) return 'K';
    if (/^[A-Z]{2,6}$/.test(t)) return 'E';
    const low = t.toLowerCase(), v = (low.match(/[aeiou]/g) || []).length / low.length; return /^[A-Za-z][a-z]*$/.test(t) && v >= .25 && v <= .7 && !/[^aeiouy]{4}|kj|kl$|dk|jk|uk$|uq|wq|[fhqx]k|iz|kz/.test(low) ? 'e' : /^[A-Za-z]+$/.test(t) && (v < .2 || /kj|dk|jk|uq|[^aeiouy]{4}/.test(low)) ? 'k' : '?';
  }
  /* mode: auto, kruti (everything is Kruti Dev) or unicode (nothing is) */
  function toUnicode(text, mode = 'auto') {
    if (mode === 'unicode') return text;
    return text.split('\n').map(line => {
      if (mode === 'kruti' || mode === 'shree') return line.split(/([\u0900-\u097f]+)/).map((p, i) => i % 2 ? p : mode === 'shree' ? shreeToUnicode(p) : krutiToUnicode(p)).join('');
      const parts = line.split(/(\s+)/), kind = parts.map((p, i) => i % 2 || !p ? '' : tokenKind(p)), sure = kind.filter(k => k === 'K').length, weak = kind.filter(k => k === 'k').length, eng = kind.filter(k => k === 'E' || k === 'e').length, guess = kind.filter(k => k === 'e').length;
      if (!sure && !(weak && weak > eng)) return line;
      const real = kind.map((k, i) => k === 'k' ? 'K' : k === 'e' ? sure + weak > guess ? 'K' : 'E' : // a word that only looks English follows the rest of its line
         k === '?' ? /^[\d\s.,:/%₹$+-]+$/.test(parts[i]) && /\d/.test(parts[i]) ? 'N' : '' : k); let last = real.find(k => k === 'K' || k === 'E');
      return parts.map((p, i) => { if (i % 2 || !p) return p; if (real[i] === 'K' || real[i] === 'E') last = real[i]; return real[i] !== 'N' && last === 'K' && !/[\u0900-\u097f]/.test(p) ? krutiToUnicode(p) : p; }).join('');
    }).join('\n');
  }

  /* ---------- Unicode to Shree-Lipi ---------- */
  const uni = t => Object.fromEntries(Object.entries(pairs(t)).map(([k, v]) => [k, v.split('+').map(x => String.fromCodePoint(parseInt(x, 16))).join('')]));
  const S_FULL = uni('क=48 ख=49 ग=4a घ=4b ङ=4c च=4d छ=4e ज=4f झ=50 ञ=c4+6d ट=51 ठ=52 ड=53 ढ=54 ण=55 त=56 थ=57 द=58 ध=59 न=5a प=6e फ=5c ब=7e भ=5e म=5f य=60 र=61 ल=62 ळ=69 व=64 श=65 ष=66 स=67 ह=68 ख़=2dc क्ष=6a ज्ञ=6b श्र=6c क्क=b8 क्त=ba ख्र=bc ग्न=be झ्र=c3 ट्ट=c5 ट्ठ=c6 ठ्ठ=c7 ड्ड=c8 ढ्ढ=c9 ड्ढ=2013 त्र=cc त्त=ce+6d द्र=d0 द्ग=d2 द्घ=d3 द्द=d4 द्ध=d5 द्न=d6 द्ब=d7 द्भ=d8 द्म=d9 द्य=da द्व=db न्न=de प्र=e0 प्त=e1 ल्ल=201e श्च=fc श्न=fd श्व=153 ष्ट=ef ष्ठ=f0 स्र=f2 स्त्र=f3 ह्र=f5 ह्म=f7 ह्य=f8 ह्व=2c6 ह्ण=2020 ह्ल=2021 ह्न=2022 ङ्ग=201c ङ्घ=201d ङ्क्ष=ac');
  const S_HALF = uni('क=160 ख=bb ग=bd घ=bf च=c0 ज=c1 झ=c2 ञ=c4 ण=ca त=cb थ=cf ध=dc न=dd प=df फ=e2 ब=e3 भ=e4 म=e5 य=e6 ल=eb व=ec श=ed ष=ee स=f1 ह=f4 ळ=f9 ख़=2122 क्ष=fa त्र=cd त्त=ce');
  const S_VOWEL = uni('अ=41 आ=41+6d इ=42 ई=42+a9 उ=43 ऊ=44+24 ऋ=46+24 ॠ=47+24 ए=45 ऐ=45+6f ऍ=41+b0 ऎ=45 ऑ=41+6d+b0 ऒ=41+6d+6f ओ=41+6d+6f औ=41+6d+a1 ऽ=40 ॐ=203a');
  const S_SIGN = uni('।=26 ॥=26+26 ॰=2e ०=30 १=31 २=32 ३=33 ४=34 ५=35 ६=36 ७=37 ८=38 ९=39 ‘=22 ’=27 “=22+22 ”=27+27');
  const VIRAMA = '\xb2', ROUND = /[छटठडढङ]$/, DOWN = new Set([...'छटठडढङदहझ', 'द्र', 'ट्ट']), missing = new Set();
  /* Letters with an arm on the right need a blank after them, or the next letter lands on the arm */
  const space = body => { const c = body.replace(/[\xab\xb4\xb5\xb2\u2039]+$/, '').at(-1); return 'DFGH\\\xb8\xba\xea'.includes(c) ? '$' : 'LNQRST\xc5\xc6\xc7\xc8\xc9\u2013\xef\xf0'.includes(c) ? '>' : ''; };
  const join = (body, mark) => { const gap = space(body); if (!gap || !mark) return body + (mark || gap); if (!/^[\x6d\x72\x74\x75\x76]/.test(mark)) return body + mark + gap; return body + gap + (gap === '$' ? {'\x72': '\x73', '\x74': '\x73\xa7', '\x75': '\x73\xa9', '\x76': '\x73\xaa'}[mark] || mark : mark); };
  function cluster(text) {
    const l = text.match(new RegExp(`${C}${NUKTA}?`, 'g')), key = a => a.join(H), n = l.length; let out = '', i = 0;
    const dotted = (T, k) => T[k] ?? (k.endsWith(NUKTA) && T[k.slice(0, -1)] ? (/[डढळ]/.test(k) ? '\u2039' : '\xb5') + T[k.slice(0, -1)] : undefined), full = k => dotted(S_FULL, k), half = k => dotted(S_HALF, k); // the dot is drawn to the right, so it is typed before its letter
    const build = a => { // letters joined into one, the last one whole
      let s = ''; for (let i = 0; i < a.length;) {
        let hit = 0; for (let j = a.length; j > i && !hit; j--) { const k = key(a.slice(i, j)); if (j === a.length ? full(k) : half(k)) { s += j === a.length ? full(k) : half(k); hit = j - i; } else if (j < a.length && j - i > 1 && full(k) && a[j] === 'य' && ROUND.test(k)) { s += full(k); hit = j - i; } }
        if (!hit) { const x = a[i], next = a[i + 1]; if (next === 'र' && a[i + 2] === undefined) { s += full(x) + (ROUND.test(x) ? '\xb4' : '\xab'); hit = 2; } else if (next === 'य' && ROUND.test(x)) { s += full(x); hit = 1; } else { s += full(x) + VIRAMA + space(full(x)); hit = 1; } }
        if (hit && i + hit === a.length - 1 && a[a.length - 1] === 'य' && ROUND.test(a[i + hit - 1])) { s += '\xe7'; return s; } i += hit;
      } return s;
    };
    /* a final र hangs under the letter before it, unless that pair has its own shape */
    if (n > 1 && l[n - 1] === 'र') { for (let j = 0; j < n - 1; j++) if (S_FULL[key(l.slice(j))]) return (j ? halves(l.slice(0, j)) : '') + S_FULL[key(l.slice(j))]; return build(l.slice(0, -1)) + (/[टठडढछङ]/.test(l[n - 2]) ? '\xb4' : '\xab'); }
    function halves(a) { let s = ''; for (let i = 0; i < a.length;) { let hit = 0; for (let j = a.length; j > i && !hit; j--) { const k = key(a.slice(i, j)); if (half(k)) { s += half(k); hit = j - i; } } if (!hit) { s += full(a[i]) + VIRAMA + space(full(a[i])); hit = 1; } i += hit; } return s; }
    return build(l);
  }
  const SYL = new RegExp(`(र${H}\u200d)|(र${H}(?=${C}))?(${C}${NUKTA}?(?:${H}[\u200c\u200d]?${C}${NUKTA}?)*)(${H}[\u200c\u200d]?(?!${C}))?([\u093e-\u094c\u0944]*)([ंँ]?)(ः?)|([\u0904-\u0914\u0960ऽॐ])([ा-ौ]*)([ंँ]?)(ः?)|([\\s\\S])`, 'gu');
  function vowelSign(m, reph, dot) {
    const r = !!reph, d = !!dot, moon = dot === 'ँ', top = (e, er, ed, erd) => d ? r ? erd : ed : r ? er : e;
    switch (m) {
      case 'ा': return '\x6d' + vowelSign('', reph, dot);
      case 'े': case 'ॆ': return top('\x6f', '\x7d', '\x7c', '\x5d'); case 'ै': return top('\xa1', '\xa3', '\xa2', '\xa4');
      case 'ो': case 'ॊ': return '\x6d' + top('\x6f', '\x7d', '\x7c', '\x5d'); case 'ौ': return '\x6d' + top('\xa1', '\xa3', '\xa2', '\xa4');
      case 'ी': return top('\x72', '\x75', '\x74', '\x76'); case 'ॅ': return '\xb0' + (r ? '\xa9' : '') + (d ? '\xa7' : ''); case 'ॉ': return '\x6d\xb0' + (r ? '\xa9' : '') + (d ? '\xa7' : '');
      default: return r ? d ? '\xaa' : '\xa9' : d ? moon ? '\xb1' : '\xa7' : '';
    }
  }
  const joinBoth = (body, low, top) => /^[\x6d\x72\x74-\x76]/.test(top) ? join(body, low) + top : join(body, low + top);
  /* One spelling for every letter. Marathi writes the eyelash र as ऱ् and the short sound as ॲ. Vedic accents have no place in these fonts. */
  const tidy = t => t.normalize('NFC').replace(/\u0931\u094d(?=[\u0915-\u0939])/g, 'र' + H + '\u200d').replace(/[\u0929\u0931\u0934\u0958-\u095f]/g, c => c.normalize('NFD')).replace(/ॲ/g, 'ऍ').replace(/[\u200b\u0951-\u0954]/g, '').replace(/ा([ेै])/g, (_, x) => x === 'े' ? 'ो' : 'ौ');
  function hindiToShree(t) {
    t = tidy(t);
    return t.replace(SYL, (all, eyelash, reph, cons, halant, sign, dot, vis, vowel, vs, vdot, vvis, other) => {
      if (eyelash) return '\xe8';
      if (cons) {
        cons = cons.replace(/[\u200c\u200d]/g, ''); const last = cons.match(new RegExp(`(${C})${NUKTA}?$`))[1], bend = new RegExp(`${H}र$`).test(cons), low = DOWN.has(last) || bend && DOWN.has(cons.slice(0, -2).slice(-1)) || /[द][्]/.test(cons); let body, after = '', pre = '', m = [...(sign || '')];
        if (m.includes('ि')) { pre = 1; m = m.filter(x => x !== 'ि'); }
        const under = m.find(x => 'ुूृॄ'.includes(x)), over = m.find(x => !'ुूृॄ'.includes(x));
        if (cons === 'र' && (under === 'ु' || under === 'ू')) body = under === 'ु' ? '\xe9' : '\xea'; else if (cons === 'द' && under === 'ृ') body = '\xd1'; else if (cons === 'ह' && under === 'ृ') body = '\xf6';
        else { body = cluster(cons); if (under) { if (bend && body.endsWith('\xb4') && 'ुू'.includes(under)) { body = body.slice(0, -1); after = under === 'ु' ? '\xae' : '\xaf'; } else after = under === 'ु' ? low ? '\xfe' : '\x77' : under === 'ू' ? low ? '\xff' : '\x79' : under === 'ृ' ? '\xa5' : '\xa6'; } }
        const wide = body.replace(/[\xab\xb4\xb5\u2039\xb2\x6d$>]/g, '').length > 1; if (pre) pre = wide ? '\x70' : dot && !reph ? '\x71' : cons === 'र' ? '\x5b' : '\x7b'; // the hook of ि comes in four lengths
        const gap = halant ? VIRAMA : after;
        return (pre || '') + (pre ? join(body, gap + (reph || wide && dot ? vowelSign('', reph, dot) : '')) : gap ? joinBoth(body, gap, vowelSign(over, reph, dot)) : join(body, vowelSign(over, reph, dot))) + (vis ? '\u2026' : '');
      }
      if (vowel) { const v = S_VOWEL[vowel]; if (!v) { missing.add(vowel); return vowel; } let s = v; if (vdot) s = vowel === 'ई' ? '\x42\xaa' : /[ऐओ]/.test(vowel) ? v.slice(0, -1) + '\x7c' : vowel === 'औ' ? v.slice(0, -1) + '\xa2' : v.replace('$', '') + (vdot === 'ँ' ? '\xb1' : '\xa7') + (v.endsWith('$') ? '$' : ''); return s + [...vs].map(x => vowelSign(x)).join('') + (vvis ? '\u2026' : ''); }
      if (S_SIGN[other]) return S_SIGN[other]; if (other === '–' || other === '—') return '-'; if (/[\u200c\u200d]/.test(other)) return '';
      if (other === 'ः') return '\u2026'; if (other === 'ं') return '\xa7'; if (other === 'ँ') return '\xb1'; if (other === H) return VIRAMA; if (other === NUKTA) return '\xb5'; if (/[\u0900-\u097f]/.test(other)) missing.add(other); return other;
    });
  }

  /* ---------- Unicode to Kruti Dev ---------- */
  const K_FULL = pairs(`क=d ख=[k ग=x घ=?k ङ=³ च=p छ=N ज=t झ=> ञ=¥ ट=V ठ=B ड=M ढ=< ण=.k त=r थ=Fk द=n ध=/k न=u प=i फ=Q ब=c भ=Hk म=e य=; र=j ल=y ळ=G व=o श='k ष="k स=l ह=g क्ष={k त्र== ज्ञ=K श्र=J द्य=| द्व=} प्र=ç क्र=Ø फ्र=Ý द्र=æ द्द=í द्ध=) ट्ट=ê ट्ठ=ë ड्ड=ì ड्ढ=ï ठ्ठ=ð ह्न=à ह्य=á ह्म=ã क्त=ä न्न=é त्त=Ùk स्त्र=L= क्क=ô द्भ=ö द्म=ù`);
  const K_HALF = pairs(`ष=" श=' ण=. ध=/ घ=? ब=C क=D म=E थ=F भ=H प=I स=L व=O च=P त=R ज=T न=U ग=X ल=Y ख=[ क्ष={ त्र=« फ=¶ य=¸ ह=º झ=÷ त्त=Ù न्न=™`);
  const K_VOWEL = pairs('अ=v आ=vk इ=b ई=bZ उ=m ऊ=Å ऋ=_ ए=, ऐ=,s ऍ=vW ऎ=, ऑ=vkW ऒ=vks ओ=vks औ=vkS ऽ=·'), K_MARK = pairs('ा=k ि= ी=h ु=q ू=w ृ=` ॄ=§ े=s ॆ=s ै=S ो=ks ॊ=ks ौ=kS ॅ=W ॉ=kW ं=a ँ=¡ ः=%');
  const K_SIGN = pairs('।=A ॥=AA ॰=ñ ०=å १=ƒ २=„ ३=… ४=† ५=‡ ६=ˆ ७=‰ ८=Š ९=‹ ‘=^ ’=* “=ß ”=Þ ,=] .=- -=& –=& —=& ;=( :=% ?=\\ (=¼ )=½ /=@ +=$ ×=× ÷=»'); K_SIGN['='] = '¾';
  function krutiCluster(text) {
    const l = text.match(new RegExp(`${C}${NUKTA}?`, 'g')), n = l.length, dot = (T, k) => T[k] ?? (k.endsWith(NUKTA) && T[k.slice(0, -1)] ? T[k.slice(0, -1)] + '+' : undefined), key = a => a.join(H);
    const build = (a, i = 0, s = '') => { while (i < a.length) { let hit = 0; for (let j = a.length; j > i && !hit; j--) { const x = dot(j === a.length ? K_FULL : K_HALF, key(a.slice(i, j))); if (x) { s += x; hit = j - i; } } if (!hit) { const ya = i + 2 === a.length && a[i + 1] === 'य' && ROUND.test(a[i]); s += dot(K_FULL, a[i]) + (ya ? 'î' : '~'); hit = ya ? 2 : 1; } i += hit; } return s; };
    if (n > 1 && l[n - 1] === 'र' && !l.some((_, j) => j < n - 1 && K_FULL[key(l.slice(j))])) return build(l.slice(0, -1)) + (/[टठडढछङ]$/.test(l[n - 2]) ? 'ª' : 'z'); return build(l);
  }
  function hindiToKruti(t) {
    return tidy(t).replace(SYL, (all, eyelash, reph, cons, halant, sign, dot, vis, vowel, vs, vdot, vvis, other) => {
      if (eyelash) return 'Ú'; const marks = m => [...(m || '')].map(x => K_MARK[x] ?? '').join('');
      if (cons) {
        cons = cons.replace(/[\u200c\u200d]/g, ''); let m = sign || '', body = {'रु': '#', 'रू': ':', 'दृ': '–', 'हृ': 'â', 'कृ': 'Ñ'}[cons + m[0]]; if (body) m = m.slice(1); else body = krutiCluster(cons);
        return (m.includes('ि') ? 'f' : '') + body + (halant ? '~' : '') + marks(m) + (reph ? 'Z' : '') + marks(dot) + marks(vis);
      }
      if (vowel) { if (!K_VOWEL[vowel]) { missing.add(vowel); return vowel; } return K_VOWEL[vowel] + marks(vs) + marks(vdot) + marks(vvis); }
      if (K_SIGN[other]) return K_SIGN[other]; if (K_MARK[other]) return K_MARK[other]; if (other === H) return '~'; if (other === NUKTA) return '+'; if (/[\u200c\u200d]/.test(other)) return ''; if (/[\u0900-\u097f]/.test(other)) missing.add(other); return other;
    });
  }

  /* ---------- Shree-Lipi to Unicode ---------- */
  const HANG = '\ue00a', DOT = '\ue00b', back = {}; // HANG marks र, व or य drawn under or after a letter, DOT a nukta typed before its letter
  for (const [k, v] of Object.entries(S_FULL)) if (v.length === 1) back[v] = k; for (const [k, v] of Object.entries(S_HALF)) back[v] = k + SOFT; for (const [k, v] of Object.entries(S_VOWEL)) if (v.length === 1) back[v] = k; for (const [k, v] of Object.entries(S_SIGN)) if (v.length === 1 && k !== '॰') back[v] = k;
  Object.assign(back, pairs('D=ऊ F=ऋ G=ॠ E=ए c=ल b=ल m=ा r=ी s=ी w=ु x=ु y=ू z=ू o=े'), code('ea=रू e9=रु d1=दृ f6=हृ a1=ै a5=ृ a6=ॄ a7=ं a8=ं b0=ॅ b1=ँ b2=् fe=ु ff=ू 2026=ः 81=× 8d=− 8f=÷ b7=• 2219=• b9=क्व 192=च्च'), {'$': '', '>': '', '\x9d': '', '\xad': '', '\u0178': '', '\x90': ' ', '[': I, '{': I, 'p': I, 'q': I_M, '|': 'ें', '}': 'े' + REPH, ']': 'े' + REPH + 'ं', 't': 'ीं', 'u': 'ी' + REPH, 'v': 'ी' + REPH + 'ं', '\xa2': 'ैं', '\xa3': 'ै' + REPH, '\xa4': 'ै' + REPH + 'ं', '\xa9': REPH, '\xaa': REPH + 'ं', '\xab': HANG + 'र', '\u0152': HANG + 'र', '\xb4': HANG + 'र', '\u2014': HANG + 'र', '\u2030': HANG + 'व', '\xe7': HANG + 'य', '\xae': HANG + 'रु', '\xaf': HANG + 'रू', '\xe8': 'र' + H + '\u200d', '\xfb': 'श' + SOFT, '\xb5': DOT, '\u2039': DOT, '\xb3': 'क' + SOFT, '\xb6': 'य', '\u2018': 'म', '\u2019': 'फ', '\u201a': 'ज' + SOFT});
  const OLDER = {'\xb6': 'ङ्म', '\u2018': 'ङ्क', '\u2019': 'ङ्ख', '\u201a': 'ङ' + SOFT, '\xb3': HANG + 'न'}; // SHREE-DEV fonts without the 7 draw these differently
  function shreeToUnicode(t, font) {
    const old = /shree-?dev-/i.test(font || ''); let s = ''; for (const c of fromSymbol(t.replace(/\u0081/g, '×').replace(/\u008d/g, '−').replace(/\u008f/g, '÷').replace(/\u009d/g, ''))) s += (old ? OLDER[c] : undefined) ?? back[c] ?? c;
    s = s.replace(/‘‘/g, '“').replace(/’’/g, '”').replace(/।।/g, '॥').replace(new RegExp(`([\u093e-\u094c\u0900-\u0902${REPH}]+)((?:${HANG}[रवयन])+)`, 'g'), '$2$1').replace(new RegExp(HANG, 'g'), H);
    s = s.replace(new RegExp(`${DOT}([${I}${I_M}]?)(${C})`, 'g'), '$1$2' + NUKTA).replace(new RegExp(DOT, 'g'), NUKTA);
    return assemble(s);
  }

  /* Splits text into Hindi pieces (Shree-Lipi codes) and everything else (normal font) */
  const NEUTRAL = /[\s!%()*+,\-./:;=?‘’“”–—\u200c\u200d]/, K_NEUTRAL = /[\s!()+,\-./:;=?‘’“”–—\u200c\u200d]/, HINDI = /[\u0900-\u097f]/;
  function split(text, to = 'shree') {
    const neutral = to === 'kruti' ? K_NEUTRAL : NEUTRAL, make = to === 'kruti' ? hindiToKruti : to === 'unicode' ? t => t : hindiToShree;
    const l = []; for (const c of text) { const k = HINDI.test(c) ? 'h' : neutral.test(c) ? 'n' : 'e', p = l.at(-1); if (p && (p.k === k || k === 'n')) p.t += c; else if (p && p.k === 'n') { p.k = k; p.t += c; } else l.push({k, t: c}); }
    return l.map(p => p.k === 'h' ? {shree: true, uni: p.t, text: make(p.t)} : {shree: false, uni: p.t, text: p.t});
  }

  /* ---------- Hinglish to Hindi ---------- */
  const HING = pairs(`namaste=नमस्ते namaskar=नमस्कार aap=आप aapka=आपका aapki=आपकी aapke=आपके aapko=आपको aapne=आपने hum=हम hamara=हमारा hamari=हमारी hamare=हमारे humara=हमारा humko=हमको hume=हमें hamein=हमें main=मैं mein=में me=में mera=मेरा meri=मेरी mere=मेरे mujhe=मुझे maine=मैंने tum=तुम tumhara=तुम्हारा tumhari=तुम्हारी tumhare=तुम्हारे tumhe=तुम्हें tu=तू tera=तेरा teri=तेरी tere=तेरे wo=वो woh=वह vah=वह yah=यह yeh=यह ye=ये ve=वे uska=उसका uski=उसकी uske=उसके usko=उसको use=उसे usne=उसने iska=इसका iski=इसकी iske=इसके isko=इसको ise=इसे isne=इसने unka=उनका unki=उनकी unke=उनके unhe=उन्हें unko=उनको inka=इनका inki=इनकी inke=इनके inhe=इन्हें apna=अपना apni=अपनी apne=अपने kaun=कौन kon=कौन kya=क्या kyu=क्यों kyun=क्यों kyon=क्यों kyunki=क्योंकि kyonki=क्योंकि kab=कब kahan=कहाँ kaha=कहा kaise=कैसे kaisa=कैसा kaisi=कैसी kitna=कितना kitne=कितने kitni=कितनी jab=जब tab=तब jahan=जहाँ yahan=यहाँ yaha=यहाँ wahan=वहाँ waha=वहाँ ab=अब abhi=अभी phir=फिर fir=फिर kabhi=कभी
    hai=है hain=हैं ho=हो hu=हूँ hoon=हूँ hun=हूँ tha=था thi=थी the=थे hoga=होगा hogi=होगी honge=होंगे hona=होना hota=होता hoti=होती hote=होते hua=हुआ hui=हुई hue=हुए gaya=गया gayi=गई gaye=गए jana=जाना jaana=जाना jata=जाता jati=जाती jate=जाते jayega=जाएगा jayegi=जाएगी jayenge=जाएंगे raha=रहा rahi=रही rahe=रहे rahega=रहेगा karna=करना karta=करता karti=करती karte=करते kare=करे karen=करें karein=करें karo=करो karke=करके kar=कर kiya=किया kiye=किए ki=की ka=का ke=के ko=को se=से ne=ने par=पर pe=पे tak=तक aur=और ya=या to=तो bhi=भी hi=ही nahi=नहीं nahin=नहीं nhi=नहीं na=ना mat=मत haan=हाँ han=हाँ ji=जी agar=अगर lekin=लेकिन magar=मगर isliye=इसलिए taki=ताकि jo=जो jaise=जैसे jaisa=जैसा waise=वैसे aisa=ऐसा aise=ऐसे aisi=ऐसी sab=सब sabhi=सभी kuch=कुछ koi=कोई kisi=किसी har=हर ek=एक do=दो teen=तीन char=चार chaar=चार paanch=पाँच panch=पाँच chhah=छह saat=सात aath=आठ nau=नौ das=दस sau=सौ hazar=हज़ार hazaar=हज़ार lakh=लाख crore=करोड़ karod=करोड़ pahla=पहला pehla=पहला pehle=पहले pahle=पहले dusra=दूसरा doosra=दूसरा baad=बाद saath=साथ sath=साथ andar=अंदर bahar=बाहर upar=ऊपर niche=नीचे neeche=नीचे paas=पास pas=पास dur=दूर door=दूर bich=बीच beech=बीच liye=लिए wala=वाला wali=वाली wale=वाले
    aaj=आज kal=कल parso=परसों din=दिन raat=रात subah=सुबह shaam=शाम sham=शाम samay=समय saal=साल mahina=महीना hafta=हफ़्ता ghar=घर dukan=दुकान dukaan=दुकान gaon=गाँव shahar=शहर sheher=शहर desh=देश bharat=भारत hindi=हिंदी naam=नाम nam=नाम kaam=काम kam=कम baat=बात log=लोग logo=लोगों bhai=भाई behan=बहन bahan=बहन maa=माँ mata=माता pita=पिता beta=बेटा beti=बेटी dost=दोस्त pyar=प्यार jeevan=जीवन jivan=जीवन duniya=दुनिया paani=पानी pani=पानी khana=खाना kitab=किताब paisa=पैसा paise=पैसे rupaye=रुपये rupay=रुपये rupye=रुपये kimat=कीमत daam=दाम achha=अच्छा accha=अच्छा acha=अच्छा achhi=अच्छी acchi=अच्छी achhe=अच्छे acche=अच्छे bura=बुरा bada=बड़ा badi=बड़ी bade=बड़े chhota=छोटा chota=छोटा chhoti=छोटी chhote=छोटे naya=नया nayi=नई naye=नए purana=पुराना purani=पुरानी purane=पुराने bahut=बहुत bohot=बहुत zyada=ज़्यादा jyada=ज़्यादा thoda=थोड़ा thodi=थोड़ी sirf=सिर्फ़ bas=बस sahi=सही galat=गलत theek=ठीक thik=ठीक zaroor=ज़रूर jarur=ज़रूर zaruri=ज़रूरी jaruri=ज़रूरी shukriya=शुक्रिया dhanyavad=धन्यवाद dhanyawad=धन्यवाद kripya=कृपया swagat=स्वागत suchna=सूचना soochna=सूचना jankari=जानकारी jaankari=जानकारी shri=श्री shree=श्री shrimati=श्रीमती
    chahiye=चाहिए chahte=चाहते chahta=चाहता sakta=सकता sakti=सकती sakte=सकते dena=देना dete=देते deta=देता diya=दिया diye=दिए do=दो de=दे len=लेन lena=लेना leta=लेता liya=लिया le=ले milta=मिलता milega=मिलेगा milegi=मिलेगी mila=मिला mil=मिल milna=मिलना dekho=देखो dekhna=देखना dekha=देखा dekhe=देखें bolo=बोलो bolna=बोलना bola=बोला batao=बताओ bataya=बताया likha=लिखा likhna=लिखना likho=लिखो padhna=पढ़ना padho=पढ़ो aana=आना aaya=आया aayi=आई aaye=आए aao=आओ jao=जाओ chalo=चलो chalna=चलना rakho=रखो rakhna=रखना bana=बना banana=बनाना banao=बनाओ banaya=बनाया lagta=लगता lagti=लगती laga=लगा pata=पता patha=पढ़ा khareedna=खरीदना kharidna=खरीदना bechna=बेचना khareeda=खरीदा school=स्कूल office=ऑफिस mobile=मोबाइल`);
  const CLASH = set('main me the to use do is in us ne par pe ho hi he so hum man din log door pas bas banana kal jo ya na len ke de le ab se mat has sham school office mobile lakh crore nam char bola made tab');
  const CONS = [['ksh', 'क्ष'], ['chh', 'छ'], ['shr', 'श्र'], ['gy', 'ज्ञ'], ['kh', 'ख'], ['gh', 'घ'], ['ch', 'च'], ['jh', 'झ'], ['th', 'थ'], ['dh', 'ध'], ['ph', 'फ'], ['bh', 'भ'], ['sh', 'श'], ['ck', 'क'], ['k', 'क'], ['c', 'क'], ['q', 'क'], ['g', 'ग'], ['j', 'ज'], ['z', 'ज़'], ['t', 'त'], ['d', 'द'], ['n', 'न'], ['p', 'प'], ['f', 'फ'], ['b', 'ब'], ['m', 'म'], ['y', 'य'], ['r', 'र'], ['l', 'ल'], ['v', 'व'], ['w', 'व'], ['s', 'स'], ['h', 'ह'], ['x', 'क्स']];
  const VOW = [['aa', 'आ', 'ा'], ['ee', 'ई', 'ी'], ['ii', 'ई', 'ी'], ['oo', 'ऊ', 'ू'], ['uu', 'ऊ', 'ू'], ['ai', 'ऐ', 'ै'], ['au', 'औ', 'ौ'], ['ou', 'औ', 'ौ'], ['a', 'अ', ''], ['i', 'इ', 'ि'], ['u', 'उ', 'ु'], ['e', 'ए', 'े'], ['o', 'ओ', 'ो']];
  function spell(word) {
    const w = word.toLowerCase(); let o = '', i = 0, prev = ''; // prev: '' at the start, v after a vowel, or the last consonant
    while (i < w.length) {
      const v = VOW.find(x => w.startsWith(x[0], i)); if (v) { const end = i + v[0].length === w.length; o += prev && prev !== 'v' ? end && v[0] === 'a' ? 'ा' : end && v[0] === 'i' ? 'ी' : end && v[0] === 'u' ? 'ू' : v[2] : v[1]; prev = 'v'; i += v[0].length; continue; }
      const c = CONS.find(x => w.startsWith(x[0], i)); if (!c) { o += w[i++]; prev = 'v'; continue; }
      const nx = w.slice(i + c[0].length); if ((c[0] === 'n' && /^(?:[kgtdj]|ch)/.test(nx) || c[0] === 'm' && /^[pb]/.test(nx)) && prev) { o += 'ं'; prev = 'v'; i += 1; continue; }
      if (prev && prev !== 'v' && (prev === c[0] || 'yrvw'.includes(c[0]) && (o.length === 1 || c[0] === 'y') || prev === 's' && /^[tkp]/.test(c[0]) || prev === 'sh' && /^[tkvn]/.test(c[0]) || prev === 'k' && c[0] === 't' && nx[0] === 'i')) o += H; o += c[1]; prev = c[0]; i += c[0].length;
    } return o;
  }
  /* mode: keep, known (only words from the list, in sentences that are Hinglish) or all */
  function hinglish(text, mode) {
    if (mode === 'keep') return text;
    return text.split(/(\n|[.!?।]\s)/).map(s => {
      const words = s.match(/[A-Za-z]+/g) || [], sure = words.filter(w => HING[w.toLowerCase()] && !CLASH.has(w.toLowerCase())).length, eng = words.filter(w => E_WORDS.has(w.toLowerCase()) && !HING[w.toLowerCase()]).length, ok = sure > 0 && sure >= eng;
      return s.replace(/(?:https?:\/\/|www\.)\S+|\S+@\S+\.\S+|[A-Za-z]+/g, w => { const k = w.toLowerCase(); if (!/^[A-Za-z]+$/.test(w)) return w; if (mode === 'all') return HING[k] || (/^[A-Z]{2,}$/.test(w) ? w : spell(w)); return HING[k] && (ok || !CLASH.has(k) && words.length === 1) && !/^[A-Z]{2,}$/.test(w) ? HING[k] : w; });
    }).join('');
  }
  const ansi = t => Uint8Array.from(t, c => { const n = c.charCodeAt(0); if (n < 128 || n > 159 && n < 256) return n; const i = CP.indexOf(c); return i < 0 ? 63 : i + 128; });
  return {krutiToUnicode, shreeToUnicode, toUnicode, hindiToShree, hindiToKruti, split, hinglish, spell, ansi, missing, MARK, C, H, isKruti: n => /kruti|devlys/i.test(n || ''), isShree: n => /shree[-\s]?(dev|lipi)/i.test(n || ''), isOther: n => /chanakya|shivaji|walkman|susha|akruti|bhaskar|aps[-\s]|4c\s?gandhi|krishna|preeti|kundli/i.test(n || '')};
})();
