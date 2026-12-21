/* EHEIM Family — bibliothèque d'entretiens sans dépendance.
 * Les réponses sont chargées à la demande depuis les JSON canoniques.
 * L'état persistant appartient exclusivement au module partagé FamilyState.
 */
'use strict';
(() => {
  const $ = selector => document.querySelector(selector);
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const button = (text, data = {}, className = '') => {
    const node = make('button', className, text);
    node.type = 'button';
    Object.assign(node.dataset, data);
    return node;
  };
  const normalize = value => String(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const levels = ['Débutant', 'Intermédiaire', 'Avancé'];
  const specialSections = ['all', 'favorites', 'mastered'];
  const pageSize = 25;
  const loaded = new Map();
  const inFlight = new Map();
  let catalog = [], total = 0, validIds = new Set(), idTechnology = new Map();
  let saved, current = 'rh', page = 0, filtered = [], simulation = [], simulationIndex = 0;
  let writing = false, initialized = false, requestNumber = 0, reloadRequired = false;
  let globalState;

  function notify(message) {
    $('#toast').textContent = message;
    $('#toast').classList.add('is-visible');
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => $('#toast').classList.remove('is-visible'), 3200);
  }
  function updateState(patch) {
    writing = true;
    try { globalState.update(patch); saved = globalState.get(); }
    finally { writing = false; }
  }
  function saveFilters() {
    const latest = globalState.get();
    updateState({filters: {...latest.filters, interviews: {
      section: current, search: $('#search').value, technology: $('#technology').value,
      level: $('#level').value, status: $('#status').value, page
    }}});
  }
  function restoreFilters() {
    const state = globalState.get().filters?.interviews || {};
    const validSection = specialSections.includes(state.section) || catalog.some(s => s.id === state.section);
    current = validSection ? state.section : 'rh';
    page = Number.isSafeInteger(state.page) && state.page >= 0 ? state.page : 0;
    $('#search').value = typeof state.search === 'string' ? state.search : '';
    $('#level').value = levels.includes(state.level) ? state.level : 'all';
    $('#technology').value = catalog.some(s => s.id === state.technology) ? state.technology : 'all';
    $('#status').value = ['todo', 'favorites', 'mastered', 'pfe'].includes(state.status) ? state.status : 'all';
    updateHeading();
  }
  function questionList() { return catalog.flatMap(section => loaded.get(section.id) || []); }
  function questionById(id) {
    const section = idTechnology.get(id);
    return (loaded.get(section) || []).find(q => q.id === id);
  }
  function updateStats() {
    const known = saved.mastered.filter(id => validIds.has(id)).length;
    const favorites = saved.favorites.filter(id => validIds.has(id)).length;
    $('#done-count').textContent = known;
    $('#favorite-count').textContent = favorites;
    $('#master-nav').textContent = known;
    $('#fav-nav').textContent = favorites;
    $('#global-progress').textContent = `${known} / ${total} questions maîtrisées`;
    $('#global-meter').value = total ? known / total * 100 : 0;
    document.querySelectorAll('.tech-link span').forEach(node => {
      const section = catalog.find(item => item.id === node.dataset.id);
      node.textContent = `${section.ids.filter(id => saved.mastered.includes(id)).length}/${section.count}`;
    });
  }
  function buildNavigation() {
    const groups = [...new Set(catalog.map(s => s.category))];
    $('#categories').replaceChildren();
    $('#technology').replaceChildren();
    const first = make('option', '', 'Toutes les technologies'); first.value = 'all';
    $('#technology').append(first);
    groups.forEach(group => {
      $('#categories').append(make('p', 'category-title', group));
      const optgroup = document.createElement('optgroup'); optgroup.label = group;
      catalog.filter(s => s.category === group).forEach(section => {
        const navButton = button(section.title, {section: section.id}, 'tech-link');
        const count = make('span', '', `0/${section.count}`); count.dataset.id = section.id;
        navButton.append(count); $('#categories').append(navButton);
        const option = make('option', '', section.title); option.value = section.id; optgroup.append(option);
      });
      $('#technology').append(optgroup);
    });
    $('#hero-count').textContent = total.toLocaleString('fr-FR');
    $('#total-nav').textContent = total;
    $('#section-count').textContent = catalog.length;
  }
  function updateHeading() {
    const title = current === 'all' ? 'Toutes les questions' : current === 'favorites' ? 'Mes favoris' : current === 'mastered' ? 'Questions maîtrisées' : catalog.find(s => s.id === current)?.title || 'Bibliothèque';
    $('#section-title').textContent = title;
    $('#crumb').textContent = title;
    document.querySelectorAll('[data-section]').forEach(node => node.classList.toggle('active', node.dataset.section === current));
  }
  async function loadSection(id) {
    if (loaded.has(id)) return;
    if (inFlight.has(id)) return inFlight.get(id);
    const metadata = catalog.find(section => section.id === id);
    if (!metadata) throw new Error('Section inconnue');
    const pending = (async () => {
      const response = await fetch(`/data/${encodeURIComponent(id)}.json`, {credentials: 'same-origin'});
      if (!response.ok) throw new Error('Section indisponible');
      const data = await response.json();
      if (data.id !== id || !Array.isArray(data.questions) || data.questions.length !== metadata.count) throw new Error('Section invalide');
      const questions = data.questions.map((q, number) => {
        if (!metadata.ids.includes(q.id) || !levels.includes(q.level) || typeof q.question !== 'string' || typeof q.answer !== 'string' || (q.code !== undefined && typeof q.code !== 'string')) throw new Error('Question invalide');
        return {...q, technology: id, title: metadata.title, category: metadata.category, number: number + 1,
          search: normalize([q.question, q.answer, q.detail || '', q.code || '', metadata.title].join(' '))};
      });
      loaded.set(id, questions);
    })();
    inFlight.set(id, pending);
    try { await pending; } finally { inFlight.delete(id); }
  }
  function neededSections() {
    const technology = $('#technology').value;
    if (technology !== 'all') return [technology];
    if (!specialSections.includes(current)) return [current];
    if (current === 'favorites' || current === 'mastered') return [...new Set(saved[current].map(id => idTechnology.get(id)).filter(Boolean))];
    return catalog.map(s => s.id);
  }
  async function ensureQuestions() {
    const ticket = ++requestNumber;
    const ids = neededSections();
    const missing = ids.filter(id => !loaded.has(id));
    $('#retry-load').hidden = true;
    if (!missing.length) { $('#load-status').hidden = true; $('#questions').removeAttribute('aria-busy'); return true; }
    const status = $('#load-status'); status.hidden = false;
    $('#questions').setAttribute('aria-busy', 'true');
    let done = 0;
    status.textContent = `Chargement des questions : 0 / ${missing.length} section${missing.length > 1 ? 's' : ''}…`;
    try {
      // Lots limités : recherche globale complète sans rafale de 35 connexions.
      for (let i = 0; i < missing.length; i += 4) {
        await Promise.all(missing.slice(i, i + 4).map(async id => {
          await loadSection(id); done += 1;
          if (ticket === requestNumber) status.textContent = `Chargement des questions : ${done} / ${missing.length} sections…`;
        }));
        if (ticket !== requestNumber) return false;
      }
      if (ticket === requestNumber) status.hidden = true;
      return ticket === requestNumber;
    } catch {
      if (ticket === requestNumber) {
        status.textContent = 'Certaines questions n’ont pas pu être chargées. Vérifiez votre connexion, puis réessayez. Les sections déjà chargées restent disponibles.';
        $('#retry-load').hidden = false;
      }
      return ticket === requestNumber;
    } finally {
      if (ticket === requestNumber) $('#questions').removeAttribute('aria-busy');
    }
  }
  function getResults() {
    const terms = normalize($('#search').value.trim()).split(/\s+/).filter(Boolean);
    const technology = $('#technology').value, level = $('#level').value, status = $('#status').value;
    return questionList().filter(q =>
      (current === 'all' || (current === 'favorites' ? saved.favorites.includes(q.id) : current === 'mastered' ? saved.mastered.includes(q.id) : q.technology === current)) &&
      (technology === 'all' || q.technology === technology) && (level === 'all' || q.level === level) &&
      (status === 'all' || (status === 'pfe' ? Boolean(q.detail) : status === 'favorites' ? saved.favorites.includes(q.id) : status === 'mastered' ? saved.mastered.includes(q.id) : !saved.mastered.includes(q.id))) &&
      terms.every(term => q.search.includes(term)));
  }
  function highlight(code) {
    const fragment = document.createDocumentFragment();
    const tokens = String(code).split(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`[^`]*`|\/\/[^\n]*|#[^\n]*|\b(?:const|let|var|function|return|if|else|for|while|class|public|private|static|void|int|def|import|from|SELECT|FROM|WHERE|JOIN|GROUP|BY|async|await|new|try|catch|true|false|null|None|True|False)\b)/g);
    tokens.forEach(token => {
      const kind = /^['"`]/.test(token) ? 'tok-string' : /^(\/\/|#)/.test(token) ? 'tok-comment' : /^(const|let|var|function|return|if|else|for|while|class|public|private|static|void|int|def|import|from|SELECT|FROM|WHERE|JOIN|GROUP|BY|async|await|new|try|catch|true|false|null|None|True|False)$/.test(token) ? 'tok-keyword' : '';
      fragment.append(kind ? make('span', kind, token) : document.createTextNode(token));
    });
    return fragment;
  }
  function codeBlock(q) {
    const block = make('div', 'code-wrap');
    const head = make('div', 'code-head');
    head.append(make('span', '', q.language || q.title), button('Copier', {copy: q.id}));
    const pre = make('pre'), code = make('code'); code.append(highlight(q.code)); pre.append(code);
    block.append(head, pre); return block;
  }
  function actionButtons(q) {
    const actions = make('div', 'q-actions');
    [['favorites', '☆ Ajouter aux favoris', '★ En favoris'], ['mastered', 'Marquer comme maîtrisée', '✓ Maîtrisée']].forEach(([key, off, on]) => {
      const selected = saved[key].includes(q.id);
      const control = button(selected ? on : off, {toggle: key, id: q.id}, selected ? 'selected' : '');
      control.setAttribute('aria-pressed', String(selected)); actions.append(control);
    });
    return actions;
  }
  function answerContent(q, actions = false) {
    const fragment = document.createDocumentFragment();
    if (q.detail) fragment.append(make('strong', 'pfe-label', 'Réponse en entretien'));
    fragment.append(make('p', '', q.answer));
    if (q.detail) {
      fragment.append(make('strong', 'pfe-label', 'En pratique'), make('p', '', q.detail));
    }
    if (q.code) fragment.append(codeBlock(q));
    if (actions) fragment.append(actionButtons(q));
    return fragment;
  }
  function render() {
    filtered = getResults();
    page = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
    const baseIds = current === 'favorites' ? saved.favorites : current === 'mastered' ? saved.mastered : current === 'all' ? [...validIds] : catalog.find(s => s.id === current)?.ids || [];
    $('#section-progress').textContent = `${baseIds.filter(id => saved.mastered.includes(id)).length} / ${baseIds.length} maîtrisées · ${baseIds.filter(id => saved.favorites.includes(id)).length} favoris`;
    $('#result-count').textContent = `${filtered.length.toLocaleString('fr-FR')} question${filtered.length !== 1 ? 's' : ''} trouvée${filtered.length !== 1 ? 's' : ''}`;
    const output = $('#questions'); output.replaceChildren();
    if (!filtered.length) {
      const empty = make('div', 'empty');
      empty.append(make('h3', '', 'Aucune question ne correspond.'), make('p', '', 'Essayez un autre mot-clé ou réinitialisez les filtres.'));
      output.append(empty);
    }
    filtered.slice(page * pageSize, (page + 1) * pageSize).forEach((q, index) => {
      const position = page * pageSize + index;
      const detail = make('details', 'question'); detail.id = 'q-' + q.id;
      const summary = make('summary');
      const title = make('span', 'q-title', q.question);
      title.append(make('small', '', `${q.title} · ${q.level}${q.detail ? ' · PFE' : ''}${saved.mastered.includes(q.id) ? ' · Maîtrisée' : ''}`));
      const plus = make('span', 'q-plus', '+'); plus.setAttribute('aria-hidden', 'true');
      summary.append(make('span', 'q-number', String(position + 1).padStart(2, '0')), title, plus);
      const answer = make('div', 'answer'); answer.append(answerContent(q, true));
      const navigation = make('div', 'question-nav');
      const previous = button('← Question précédente', {move: String(position - 1)}); previous.disabled = position === 0;
      const next = button('Question suivante →', {move: String(position + 1)}); next.disabled = position === filtered.length - 1;
      navigation.append(previous, next); answer.append(navigation); detail.append(summary, answer); output.append(detail);
    });
    $('#page-info').textContent = filtered.length ? `${page + 1} / ${Math.ceil(filtered.length / pageSize)}` : '0 / 0';
    $('#prev-page').disabled = page === 0; $('#next-page').disabled = (page + 1) * pageSize >= filtered.length;
    updateStats();
  }
  function rememberSection() {
    writing = true;
    try { globalState.remember(`/entretiens/?section=${current}`); saved = globalState.get(); }
    finally { writing = false; }
  }
  async function refresh(resetPage = false) {
    if (!initialized) return;
    if (resetPage) page = 0;
    updateHeading();
    saveFilters();
    const complete = await ensureQuestions();
    if (complete) { render(); saveFilters(); }
  }
  function closeDomains() {
    document.body.classList.remove('interview-menu-open');
    $('#burger').setAttribute('aria-expanded', 'false');
  }
  async function selectSection(id) {
    if (!specialSections.includes(id) && !catalog.some(s => s.id === id)) return;
    current = id; page = 0;
    $('#technology').value = 'all'; $('#status').value = 'all'; $('#search').value = '';
    closeDomains();
    rememberSection();
    await refresh(true);
    $('.library').scrollIntoView({behavior: 'smooth', block: 'start'});
  }
  function copyFallback(value) {
    const area = make('textarea', 'copy-buffer'); area.value = value;
    $('.interview-shell').append(area); area.select(); let copied = false;
    try { copied = document.execCommand('copy'); } finally { area.remove(); }
    if (!copied) throw new Error('Copie refusée');
  }
  async function copyCode(q) {
    if (!q?.code) return;
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(q.code);
      else copyFallback(q.code);
      notify('Code copié');
    } catch {
      try { copyFallback(q.code); notify('Code copié'); }
      catch { notify('Copie indisponible : sélectionnez le code manuellement.'); }
    }
  }
  function showSimulation() {
    const q = simulation[simulationIndex];
    $('#sim-step').textContent = `${simulationIndex + 1} / ${simulation.length}`;
    $('#sim-meta').textContent = `${q.title} · ${q.level}${q.detail ? ' · PFE' : ''}`;
    $('#sim-question').textContent = q.question;
    $('#sim-answer').replaceChildren(answerContent(q));
    $('#sim-answer').hidden = true; $('#reveal').hidden = false;
    $('#sim-known').textContent = saved.mastered.includes(q.id) ? '✓ Maîtrisée' : 'Je maîtrise';
    $('#sim-next').textContent = simulationIndex === simulation.length - 1 ? 'Terminer la simulation' : 'Question suivante →';
  }
  function installEvents() {
    document.addEventListener('click', async event => {
      const control = event.target.closest('button');
      if (!control) return;
      if (control.dataset.section) { await selectSection(control.dataset.section); return; }
      if (control.dataset.copy) { await copyCode(questionById(control.dataset.copy)); return; }
      if (control.dataset.toggle) {
        const key = control.dataset.toggle, id = control.dataset.id;
        if (!['favorites', 'mastered'].includes(key) || !validIds.has(id)) return;
        const open = [...document.querySelectorAll('#questions details[open]')].map(node => node.id);
        const values = saved[key].includes(id) ? saved[key].filter(value => value !== id) : [...saved[key], id];
        updateState({[key]: values}); render();
        open.forEach(id => { const detail = document.getElementById(id); if (detail) detail.open = true; });
        return;
      }
      if (control.dataset.move !== undefined) {
        const index = Number(control.dataset.move);
        if (!Number.isSafeInteger(index) || index < 0 || index >= filtered.length) return;
        const q = filtered[index]; page = Math.floor(index / pageSize); render(); saveFilters();
        const detail = document.getElementById('q-' + q.id); detail.open = true;
        detail.querySelector('summary').focus({preventScroll: true}); detail.scrollIntoView({behavior: 'smooth', block: 'center'});
      }
    });
    $('#search').addEventListener('input', () => {
      clearTimeout(installEvents.searchTimer);
      installEvents.searchTimer = setTimeout(() => {
        // La recherche est globale : elle quitte le domaine sélectionné.
        if ($('#search').value.trim()) { current = 'all'; $('#technology').value = 'all'; }
        refresh(true);
      }, 120);
    });
    $('#technology').addEventListener('change', () => { current = 'all'; refresh(true); });
    ['level', 'status'].forEach(id => $('#' + id).addEventListener('change', () => refresh(true)));
    $('#reset').addEventListener('click', () => {
      $('#search').value = ''; $('#level').value = 'all'; $('#technology').value = 'all'; $('#status').value = 'all'; selectSection('all');
    });
    $('#open-all').title = 'Ouvrir toutes les questions de la page';
    $('#close-all').title = 'Fermer toutes les questions de la page';
    $('#open-all').addEventListener('click', () => document.querySelectorAll('#questions details').forEach(node => node.open = true));
    $('#close-all').addEventListener('click', () => document.querySelectorAll('#questions details').forEach(node => node.open = false));
    const changePage = delta => { page += delta; render(); saveFilters(); $('.list-toolbar').scrollIntoView({behavior: 'smooth'}); };
    $('#prev-page').addEventListener('click', () => changePage(-1));
    $('#next-page').addEventListener('click', () => changePage(1));
    $('#burger').addEventListener('click', () => {
      const open = document.body.classList.toggle('interview-menu-open');
      $('#burger').setAttribute('aria-expanded', String(open)); if (open) $('#close-menu').focus();
    });
    $('#close-menu').addEventListener('click', () => { closeDomains(); $('#burger').focus(); });
    $('#top').addEventListener('click', () => window.scrollTo({top: 0, behavior: 'smooth'}));
    document.addEventListener('keydown', event => {
      if (document.querySelector('dialog[open]')) return;
      if (event.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) { event.preventDefault(); $('#search').focus(); }
      if (event.key === 'Escape') closeDomains();
    });
    $('#start-sim').addEventListener('click', async () => {
      await refresh(); simulation = getResults().slice();
      if (!simulation.length) { notify('Aucune question dans les filtres sélectionnés.'); return; }
      for (let i = simulation.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1)); [simulation[i], simulation[j]] = [simulation[j], simulation[i]];
      }
      simulation = simulation.slice(0, 10); simulationIndex = 0;
      $('#simulation').hidden = false; showSimulation(); $('#simulation').scrollIntoView({behavior: 'smooth'});
    });
    $('#reveal').addEventListener('click', () => { $('#sim-answer').hidden = false; $('#reveal').hidden = true; });
    $('#sim-next').addEventListener('click', () => {
      if (++simulationIndex >= simulation.length) { $('#simulation').hidden = true; notify('Simulation terminée. Continuez à vous entraîner.'); render(); }
      else showSimulation();
    });
    $('#sim-known').addEventListener('click', () => {
      const id = simulation[simulationIndex]?.id;
      if (!id) return;
      if (!saved.mastered.includes(id)) updateState({mastered: [...saved.mastered, id]});
      $('#sim-known').textContent = '✓ Maîtrisée'; render();
    });
    $('#exit-sim').addEventListener('click', () => { $('#simulation').hidden = true; });
    document.addEventListener('family-state-change', () => {
      if (writing || !initialized) return;
      const previousFilters = JSON.stringify(saved.filters?.interviews);
      saved = globalState.get();
      if (JSON.stringify(saved.filters?.interviews) !== previousFilters) $('#simulation').hidden = true;
      else if (!$('#simulation').hidden && simulation[simulationIndex]) $('#sim-known').textContent = saved.mastered.includes(simulation[simulationIndex].id) ? '✓ Maîtrisée' : 'Je maîtrise';
      restoreFilters(); refresh();
    });
  }
  async function bootstrap() {
    const status = $('#load-status'); status.hidden = false; status.textContent = 'Chargement du catalogue…';
    $('#retry-load').hidden = true;
    try {
      globalState = window.FamilyState;
      if (!globalState) throw new Error('Préférences indisponibles');
      if (!(await globalState.ready)) { reloadRequired = true; throw new Error('Préférences indisponibles'); }
      const response = await fetch('catalog.json', {credentials: 'same-origin'});
      if (!response.ok) throw new Error('Catalogue indisponible');
      const data = await response.json();
      if (data.version !== 1 || !Array.isArray(data.sections)) throw new Error('Catalogue invalide');
      catalog = data.sections; total = data.total;
      validIds = new Set(catalog.flatMap(section => section.ids));
      idTechnology = new Map(catalog.flatMap(section => section.ids.map(id => [id, section.id])));
      saved = globalState.get(); buildNavigation(); restoreFilters();
      const requested = new URLSearchParams(location.search).get('section');
      if (requested && (specialSections.includes(requested) || catalog.some(s => s.id === requested))) { current = requested; page = 0; $('#technology').value = 'all'; $('#search').value = ''; $('#status').value = 'all'; updateHeading(); }
      if (!initialized) installEvents(); initialized = true;
      rememberSection();
      await refresh();
    } catch {
      status.textContent = reloadRequired ? 'Les préférences locales n’ont pas pu être préparées. Vérifiez votre connexion et rechargez la page ; votre progression enregistrée est conservée.' : 'La bibliothèque n’a pas pu être chargée. Vérifiez votre connexion, puis réessayez.';
      $('#retry-load').textContent = reloadRequired ? 'Recharger la page' : 'Réessayer le chargement';
      status.hidden = false; $('#retry-load').hidden = false;
    }
  }
  $('#retry-load').addEventListener('click', () => { if (reloadRequired) location.reload(); else if (initialized) refresh(); else bootstrap(); });
  bootstrap();
})();
