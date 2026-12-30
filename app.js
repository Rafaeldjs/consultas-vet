
/**
 * App de controle de consultas (frontend).
 * - API: Google Apps Script Web App (JSON)
 * - Armazenamento local: apenas config (URL + senha) no localStorage
 */
(() => {
  'use strict';

  // ===================== CONFIG / ESTADO =====================
  const STORAGE_KEY = 'consulta_app_config_v1';
  const DEFAULT_CLINICS = [
    { key: 'AMPARO', label: 'Amparo', sheet: 'AMPARO', valor: 200, retornoValor: 0 },
    { key: 'AMIPET', label: 'Amipet', sheet: 'AMIPET', valor: 250, retornoValor: 125 },
    { key: 'CVS', label: 'CVS', sheet: 'CVS', valor: 200, retornoValor: 180 },
    { key: 'HOSPPET', label: 'HospPet', sheet: 'HOSPPET', valor: 350, retornoValor: 0 },
    { key: 'ROGER', label: 'Roger', sheet: 'Roger', valor: 250, retornoValor: 0 },
    { key: 'ARCA DE NOE', label: 'Arca de No?', sheet: 'OUTROS', valor: 300, retornoValor: 0 },
    { key: 'MAIS ANIMAIS', label: 'Mais Animais', sheet: 'OUTROS', valor: 250, retornoValor: 0 },
    { key: 'DR. ANIMAL', label: 'Dr. Animal', sheet: 'OUTROS', valor: 250, retornoValor: 0 },
    { key: 'AMOR DE BICHO', label: 'Amor de Bicho', sheet: 'OUTROS', valor: 250, retornoValor: 0 },
    { key: 'IMPERIO VET', label: 'Imp?rio Vet', sheet: 'OUTROS', valor: 200, retornoValor: 0 },
    { key: 'PET SENIOR', label: 'Pet S?nior', sheet: 'OUTROS', valor: 350, retornoValor: 0 },
    { key: 'BICHOS EM CENA', label: 'Bichos em Cena', sheet: 'OUTROS', valor: 350, retornoValor: 0 },
    { key: 'CATOLICA', label: 'Cat?lica', sheet: 'OUTROS', valor: 200, retornoValor: 0 },
    { key: 'ANIMAL LIFE', label: 'Animal Life', sheet: 'OUTROS', valor: 250, retornoValor: 0 },
    { key: 'WALKER', label: 'Walker', sheet: 'OUTROS', valor: 250, retornoValor: 0 },
    { key: 'ANIMAIS DF', label: 'Animais DF', sheet: 'OUTROS', valor: 250, retornoValor: 0 },
    { key: 'CLAUDIA GODOI', label: 'Claudia Godoi', sheet: 'OUTROS', valor: 250, retornoValor: 0 },
    { key: 'ANJOS DE PATAS', label: 'Anjos de Patas', sheet: 'OUTROS', valor: 250, retornoValor: 0 }
  ];

  const state = {
    config: loadConfig(),
    clinics: DEFAULT_CLINICS.slice(),
    records: [],
    filtered: [],
    filters: {
      month: currentMonth(),
      clinic: '',
      q: '',
      paid: '' // '', 'paid', 'pending'
    },
    loading: false,
    saving: false,
    editingId: null
  };

  // ===================== ELEMENTOS =====================
  const $ = (id) => document.getElementById(id);
  const els = {
    btnSettings: $('btnSettings'),
    btnNew: $('btnNew'),
    btnToggleStats: $('btnToggleStats'),
    statsBody: $('statsBody'),
    statsChevron: $('statsChevron'),
    summaryStrip: $('summaryStrip'),
    sumTotal: $('sumTotal'),
    sumPaid: $('sumPaid'),
    sumPending: $('sumPending'),
    filterMonth: $('filterMonth'),
    filterClinic: $('filterClinic'),
    filterSearch: $('filterSearch'),
    chips: Array.from(document.querySelectorAll('.chip[data-paid]')),
    listTitle: $('listTitle'),
    listCount: $('listCount'),
    recordsList: $('recordsList'),
    clinicStats: $('clinicStats'),

    formModal: $('formModal'),
    formBackdrop: $('formBackdrop'),
    formTitle: $('formTitle'),
    btnCloseForm: $('btnCloseForm'),
    btnCancelForm: $('btnCancelForm'),
    recordForm: $('recordForm'),
    recordId: $('recordId'),
    clientRequestId: $('clientRequestId'),
    fData: $('fData'),
    fClinica: $('fClinica'),
    fPaciente: $('fPaciente'),
    fResponsavel: $('fResponsavel'),
    fProcedimento: $('fProcedimento'),
    fValor: $('fValor'),
    valorHint: $('valorHint'),
    fRetorno: $('fRetorno'),
    fPago: $('fPago'),
    formError: $('formError'),
    btnDelete: $('btnDelete'),
    btnSave: $('btnSave'),

    settingsModal: $('settingsModal'),
    settingsBackdrop: $('settingsBackdrop'),
    btnCloseSettings: $('btnCloseSettings'),
    btnCancelSettings: $('btnCancelSettings'),
    btnSaveSettings: $('btnSaveSettings'),
    cfgApiUrl: $('cfgApiUrl'),
    cfgPassword: $('cfgPassword'),
    settingsError: $('settingsError'),
    btnMigrate: $('btnMigrate'),

    toast: $('toast'),
    loadingBar: $('loadingBar')
  };

  // ===================== INICIALIZA??O =====================
  function init() {
    bindEvents();
    populateClinicSelects();
    els.filterMonth.value = state.filters.month;
    els.cfgApiUrl.value = state.config.apiUrl || '';
    els.cfgPassword.value = state.config.password || '';

    if (!state.config.apiUrl || !state.config.password) {
      openSettings('Informe a URL da API e a senha para conectar.');
      render();
      return;
    }

    loadMeta().finally(() => {
      loadRecords();
    });
  }

  function bindEvents() {
    els.btnSettings.addEventListener('click', () => openSettings());
    els.btnNew.addEventListener('click', () => openForm());
    els.btnCloseForm.addEventListener('click', closeForm);
    els.btnCancelForm.addEventListener('click', closeForm);
    els.formBackdrop.addEventListener('click', closeForm);
    els.recordForm.addEventListener('submit', onSubmitForm);
    els.btnDelete.addEventListener('click', onDeleteRecord);

    els.btnCloseSettings.addEventListener('click', closeSettings);
    els.btnCancelSettings.addEventListener('click', closeSettings);
    els.settingsBackdrop.addEventListener('click', closeSettings);
    els.btnSaveSettings.addEventListener('click', onSaveSettings);
    els.btnMigrate.addEventListener('click', onMigrate);

    els.filterMonth.addEventListener('change', () => { state.filters.month = els.filterMonth.value; loadRecords(); });
    els.filterClinic.addEventListener('change', () => { state.filters.clinic = els.filterClinic.value; applyFiltersAndRender(); });
    els.filterSearch.addEventListener('input', debounce(() => { state.filters.q = els.filterSearch.value.trim(); applyFiltersAndRender(); }, 250));
    els.chips.forEach(chip => chip.addEventListener('click', () => {
      els.chips.forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      state.filters.paid = chip.dataset.paid || '';
      applyFiltersAndRender();
    }));

    els.fClinica.addEventListener('change', onClinicChange);
    els.fProcedimento.addEventListener('change', onProcedureChange);

    els.btnToggleStats.addEventListener('click', () => {
      const expanded = els.btnToggleStats.getAttribute('aria-expanded') === 'true';
      els.btnToggleStats.setAttribute('aria-expanded', String(!expanded));
      els.statsBody.hidden = expanded;
    });

    // Fecha modais com ESC
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (els.formModal.classList.contains('show')) closeForm();
        if (els.settingsModal.classList.contains('show')) closeSettings();
      }
    });
  }

  // ===================== API =====================
  async function api(action, payload = {}) {
    if (!state.config.apiUrl) throw new Error('URL da API n?o configurada.');
    if (!state.config.password) throw new Error('Senha n?o configurada.');

    const body = JSON.stringify({
      action,
      password: state.config.password,
      ...payload
    });

    let res;
    try {
      res = await fetch(state.config.apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // evita preflight CORS
        body
      });
    } catch (err) {
      throw new Error('Falha de conex?o com a API. Verifique a URL, a internet e a implanta??o do Apps Script.');
    }

    const text = await res.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch (err) {
      throw new Error('Resposta inv?lida da API. Confirme se a URL termina com /exec e se o Web App est? publicado.');
    }

    if (!data || data.ok === false) {
      throw new Error((data && data.error) || 'Erro desconhecido na API.');
    }
    return data;
  }

  async function loadMeta() {
    try {
      const data = await api('meta', {});
      if (Array.isArray(data.clinics) && data.clinics.length) {
        // Mescla com defaults (garante lista completa)
        state.clinics = mergeClinics(DEFAULT_CLINICS, data.clinics);
        populateClinicSelects();
      }
    } catch (err) {
      // Meta ? opcional; usa defaults
      console.warn('Meta:', err.message);
    }
  }

  async function loadRecords() {
    if (!state.config.apiUrl || !state.config.password) return;
    setLoading(true);
    try {
      const data = await api('list', { month: state.filters.month || '' });
      const raw = Array.isArray(data.records) ? data.records : [];
      state.records = raw.map(r => ({
        ...r,
        _key: String(r.id || (`row:${r.sheet || ''}:${r.rowNumber || 0}`))
      }));
      // Se a API trouxe cl?nicas desconhecidas, adiciona ao filtro
      absorbClinicsFromRecords(state.records);
      applyFiltersAndRender();
    } catch (err) {
      showToast(err.message, 'error');
      renderError(err.message);
    } finally {
      setLoading(false);
    }
  }

  // ===================== RENDER =====================
  function render() {
    renderSummary();
    renderStats();
    renderList();
  }

  function applyFiltersAndRender() {
    const q = normalizeText(state.filters.q);
    const clinic = normalizeKey(state.filters.clinic);
    const paid = state.filters.paid;
    const month = state.filters.month;

    state.filtered = state.records.filter(r => {
      if (month && String(r.data || '').indexOf(month) !== 0) return false;
      if (clinic) {
        const rk = normalizeKey(r.clinicaKey || r.clinica || r.sheet || '');
        const rs = normalizeKey(r.sheet || '');
        if (rk !== clinic && rs !== clinic && normalizeKey(r.clinica) !== clinic) return false;
      }
      if (paid === 'paid' && !r.pago) return false;
      if (paid === 'pending' && r.pago) return false;
      if (q) {
        const hay = normalizeText([r.paciente, r.responsavel, r.clinica, r.procedimento, r.retorno].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    render();
  }

  function renderSummary() {
    // Resumo considera o m?s selecionado (e filtros ativos) para ficar ?til no celular
    const base = state.filtered;
    let total = 0, received = 0, pending = 0;
    base.forEach(r => {
      const v = toNumber(r.valor);
      total += v;
      if (r.pago) received += v; else pending += v;
    });
    els.sumTotal.textContent = fmtBRL(total);
    els.sumPaid.textContent = fmtBRL(received);
    els.sumPending.textContent = fmtBRL(pending);
  }

  function renderStats() {
    const month = state.filters.month;
    const base = state.records.filter(r => !month || String(r.data || '').startsWith(month));
    const map = new Map();

    base.forEach(r => {
      const key = normalizeKey(r.clinicaKey || r.clinica || r.sheet || 'OUTROS');
      const label = r.clinica || r.sheet || 'Outros';
      if (!map.has(key)) {
        map.set(key, { key, label, total: 0, count: 0, retornos: 0, received: 0, pending: 0 });
      }
      const item = map.get(key);
      const v = toNumber(r.valor);
      item.total += v;
      item.count += 1;
      if (r.pago) item.received += v; else item.pending += v;
      if (isReturnDone(r.retorno)) item.retornos += 1;
      // Mant?m o label mais "bonito"
      if (label && label.length > item.label.length) item.label = label;
    });

    const items = Array.from(map.values()).sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, 'pt-BR'));
    if (!items.length) {
      els.clinicStats.innerHTML = '<div class="muted">Sem dados para o m?s selecionado.</div>';
      return;
    }

    els.clinicStats.innerHTML = items.map(item => `
      <div class="clinic-stat">
        <div class="clinic-stat-name">${escapeHtml(item.label)}</div>
        <div class="clinic-stat-value">${fmtBRL(item.total)}</div>
        <div class="clinic-stat-meta">
          <span class="meta-pill">${item.count} consulta${item.count === 1 ? '' : 's'}</span>
          <span class="meta-pill">${item.retornos} retorno${item.retornos === 1 ? '' : 's'}</span>
          <span class="meta-pill pend">Pendente: ${fmtBRL(item.pending)}</span>
        </div>
      </div>
    `).join('');
  }

  function renderList() {
    const items = state.filtered;
    els.listCount.textContent = `${items.length} registro${items.length === 1 ? '' : 's'}`;

    const monthLabel = formatMonthLabel(state.filters.month);
    els.listTitle.textContent = monthLabel ? `Consultas ? ${monthLabel}` : 'Consultas';

    if (!items.length) {
      els.recordsList.innerHTML = `
        <div class="empty-state">
          <strong>Nenhuma consulta encontrada</strong>
          <span>Ajuste os filtros ou toque em <b>+</b> para cadastrar.</span>
        </div>`;
      return;
    }

    els.recordsList.innerHTML = items.map(r => renderCard(r)).join('');

    // Bind actions
    els.recordsList.querySelectorAll('[data-action="edit"]').forEach(btn => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-key');
        const rec = state.records.find(x => String(x._key) === String(key));
        if (rec) openForm(rec);
      });
    });
    els.recordsList.querySelectorAll('[data-action="toggle-paid"]').forEach(btn => {
      btn.addEventListener('click', () => onTogglePaid(btn.getAttribute('data-key'), btn));
    });
  }

  function renderCard(r) {
    const date = fmtDateBR(r.data);
    const paciente = escapeHtml(r.paciente || '(Sem paciente)');
    const responsavel = escapeHtml(r.responsavel || '');
    const clinica = escapeHtml(r.clinica || r.sheet || '');
    const valor = fmtBRL(toNumber(r.valor));
    const proc = escapeHtml(r.procedimento || 'Consulta');
    const pagoBadge = r.pago
      ? '<span class="badge paid">Pago</span>'
      : '<span class="badge pending">Pendente</span>';

    let retornoBadge = '';
    const ret = String(r.retorno || '').trim();
    if (ret) {
      const norm = normalizeText(ret);
      if (norm.includes('obito')) retornoBadge = `<span class="badge obito">?bito</span>`;
      else if (norm.includes('realiz')) retornoBadge = `<span class="badge return-done">Retorno realizado</span>`;
      else if (norm.includes('nao')) retornoBadge = `<span class="badge return-no">N?o realizou retorno</span>`;
      else retornoBadge = `<span class="badge">${escapeHtml(ret)}</span>`;
    }

    const safeKey = escapeAttr(String(r._key || r.id || ''));
    const safeId = escapeAttr(String(r.id || ''));

    return `
      <article class="record-card" data-key="${safeKey}" data-id="${safeId}">
        <div class="record-top">
          <div>
            <div class="record-date">${date || 'Sem data'}</div>
            <h3 class="record-pet">${paciente}</h3>
            ${responsavel ? `<div class="record-tutor">Tutor: ${responsavel}</div>` : ''}
          </div>
          <div>
            <div class="record-value">${valor}</div>
            <div class="record-clinic">${clinica}</div>
          </div>
        </div>
        <div class="badges">
          <span class="badge proc">${proc}</span>
          ${pagoBadge}
          ${retornoBadge}
        </div>
        <div class="card-actions">
          <button class="btn secondary small" data-action="toggle-paid" data-key="${safeKey}">${r.pago ? 'Marcar pendente' : 'Marcar paga'}</button>
          <button class="btn ghost small" data-action="edit" data-key="${safeKey}">Editar</button>
        </div>
      </article>`;
  }

  function renderError(message) {
    els.recordsList.innerHTML = `
      <div class="empty-state">
        <strong>N?o foi poss?vel carregar</strong>
        <span>${escapeHtml(message || 'Erro desconhecido.')}</span>
      </div>`;
  }

  // ===================== FORM / A??ES =====================
  function openForm(record = null) {
    state.editingId = record ? String(record._key || record.id || '') : null;
    els.formError.textContent = '';
    els.recordForm.reset();
    els.clientRequestId.value = '';

    if (record) {
      els.formTitle.textContent = 'Editar consulta';
      els.recordId.value = record.id || '';
      els.recordForm.dataset.sheet = record.sheet || '';
      els.recordForm.dataset.rowNumber = String(record.rowNumber || '');
      els.fData.value = toInputDate(record.data);
      els.fPaciente.value = record.paciente || '';
      els.fResponsavel.value = record.responsavel || '';
      setClinicSelectValue(record.clinicaKey || record.clinica || record.sheet || '');
      els.fProcedimento.value = normalizeProc(record.procedimento);
      els.fValor.value = toNumber(record.valor);
      els.fRetorno.value = normalizeReturnValue(record.retorno);
      els.fPago.checked = !!record.pago;
      els.btnDelete.hidden = false;
    } else {
      els.formTitle.textContent = 'Nova consulta';
      els.recordId.value = '';
      els.recordForm.dataset.sheet = '';
      els.recordForm.dataset.rowNumber = '';
      els.fData.value = todayInputDate();
      els.fProcedimento.value = 'Consulta';
      els.fRetorno.value = '';
      els.fPago.checked = false;
      els.btnDelete.hidden = true;
      // Gera requestId para idempot?ncia (evita duplicar por toque repetido)
      els.clientRequestId.value = makeClientRequestId();
      // Pr?-seleciona cl?nica do filtro ou a primeira
      const preferred = state.filters.clinic || (els.fClinica.options[1] ? els.fClinica.options[1].value : '');
      if (preferred) {
        setClinicSelectValue(preferred);
        onClinicChange();
      }
    }

    updateValorHint();
    openModal(els.formModal);
    // Foco r?pido no celular
    setTimeout(() => { (record ? els.fPaciente : els.fPaciente).focus(); }, 120);
  }

  function closeForm() {
    if (state.saving) return;
    closeModal(els.formModal);
    els.formError.textContent = '';
  }

  function onClinicChange() {
    // S? sugere valor automaticamente em cadastro novo ou quando o campo est? vazio/igual ao padr?o anterior
    if (state.editingId) {
      updateValorHint();
      return;
    }
    const clinic = getSelectedClinic();
    if (!clinic) { updateValorHint(); return; }
    const proc = els.fProcedimento.value;
    const suggested = (proc === 'Retorno') ? clinic.retornoValor : clinic.valor;
    // Se est? vazio ou 0, preenche
    const current = String(els.fValor.value).trim();
    if (current === '' || Number(current) === 0) {
      els.fValor.value = suggested;
    } else {
      // Se o usu?rio ainda n?o "personalizou" muito, atualiza quando troca de cl?nica
      // (heur?stica simples: se o valor atual ? igual ao padr?o de alguma cl?nica, substitui)
      const matchesAnyDefault = state.clinics.some(c => Number(current) === Number(c.valor) || Number(current) === Number(c.retornoValor));
      if (matchesAnyDefault) els.fValor.value = suggested;
    }
    updateValorHint();
  }

  function onProcedureChange() {
    const proc = els.fProcedimento.value;
    if (proc === 'Retorno') {
      // Se retorno cobrado, sugere valor; se n?o, sugere 0
      if (!state.editingId) {
        const clinic = getSelectedClinic();
        if (clinic) {
          const current = String(els.fValor.value).trim();
          const matchesDefault = current === '' || state.clinics.some(c => Number(current) === Number(c.valor) || Number(current) === Number(c.retornoValor));
          if (matchesDefault) els.fValor.value = clinic.retornoValor;
        }
      }
      // Sugere marcar retorno realizado
      if (!els.fRetorno.value) els.fRetorno.value = 'Retorno realizado';
    } else {
      // Consulta: se valor est? 0, sugere padr?o
      if (!state.editingId) {
        const clinic = getSelectedClinic();
        const current = String(els.fValor.value).trim();
        if (clinic && (current === '' || Number(current) === 0)) els.fValor.value = clinic.valor;
      }
    }
    updateValorHint();
  }

  function updateValorHint() {
    const clinic = getSelectedClinic();
    if (!clinic) { els.valorHint.textContent = ''; return; }
    const proc = els.fProcedimento.value;
    if (proc === 'Retorno') {
      els.valorHint.textContent = clinic.retornoValor > 0
        ? `Retorno nesta cl?nica: ${fmtBRL(clinic.retornoValor)} (pode editar).`
        : 'Retorno nesta cl?nica: R$ 0,00.';
    } else {
      els.valorHint.textContent = `Valor sugerido: ${fmtBRL(clinic.valor)} (pode editar).`;
    }
  }

  async function onSubmitForm(e) {
    e.preventDefault();
    if (state.saving) return;
    els.formError.textContent = '';

    const payload = collectFormData();
    const err = validatePayload(payload);
    if (err) {
      els.formError.textContent = err;
      return;
    }

    // Idempot?ncia para cadastro novo
    if (!state.editingId) {
      if (!els.clientRequestId.value) els.clientRequestId.value = makeClientRequestId();
      payload.clientRequestId = els.clientRequestId.value;
    } else {
      // Envia localiza??o original como fallback (registros antigos sem ID)
      const original = state.records.find(r => String(r._key) === String(state.editingId));
      if (original) {
        payload.sheet = original.sheet;
        payload.rowNumber = original.rowNumber;
        if (original.id) payload.id = original.id;
      }
    }

    setSaving(true);
    try {
      if (state.editingId) {
        const original = state.records.find(r => String(r._key) === String(state.editingId));
        await api('update', { ...payload, id: original ? (original.id || '') : '' });
        showToast('Consulta atualizada.', 'success');
      } else {
        const res = await api('create', payload);
        showToast(res && res.deduped ? (res.message || 'Consulta j? cadastrada.') : 'Consulta cadastrada.', 'success');
        // Troca o requestId para o pr?ximo cadastro
        els.clientRequestId.value = makeClientRequestId();
      }
      closeForm();
      await loadRecords();
    } catch (err) {
      els.formError.textContent = err.message;
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  function collectFormData() {
    const clinic = getSelectedClinic();
    return {
      data: els.fData.value, // yyyy-mm-dd
      paciente: els.fPaciente.value.trim(),
      responsavel: els.fResponsavel.value.trim(),
      clinica: clinic ? clinic.label : els.fClinica.value,
      clinicaKey: clinic ? clinic.key : '',
      procedimento: els.fProcedimento.value,
      valor: toNumber(els.fValor.value),
      retorno: els.fRetorno.value,
      pago: !!els.fPago.checked
    };
  }

  function validatePayload(p) {
    if (!p.data) return 'Informe a data.';
    if (!p.paciente) return 'Informe o nome do paciente (pet).';
    if (!p.clinica) return 'Selecione a cl?nica.';
    if (!(p.valor >= 0)) return 'Informe um valor v?lido.';
    if (p.procedimento !== 'Retorno' && p.valor <= 0) return 'Informe o valor da consulta.';
    return '';
  }

  async function onTogglePaid(key, btn) {
    const rec = state.records.find(r => String(r._key) === String(key));
    if (!rec) return;
    if (btn) btn.disabled = true;
    try {
      const res = await api('togglePaid', { id: rec.id || '', sheet: rec.sheet || '', rowNumber: rec.rowNumber || 0 });
      // Atualiza localmente para resposta imediata
      rec.pago = !!res.pago;
      if (res.id && !rec.id) {
        rec.id = res.id;
        rec._key = String(res.id);
      }
      applyFiltersAndRender();
      showToast(res.message || (res.pago ? 'Marcado como pago.' : 'Marcado como pendente.'), 'success');
      // Se n?o tinha ID antes, recarrega para sincronizar IDs
      if (!key || String(key).startsWith('row:')) await loadRecords();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function onDeleteRecord() {
    if (!state.editingId) return;
    const ok = confirm('Excluir esta consulta? Essa a??o n?o pode ser desfeita.');
    if (!ok) return;
    const original = state.records.find(r => String(r._key) === String(state.editingId));
    setSaving(true);
    try {
      await api('delete', { id: state.editingId, sheet: original ? original.sheet : '', rowNumber: original ? original.rowNumber : 0 });
      showToast('Consulta exclu?da.', 'success');
      closeForm();
      await loadRecords();
    } catch (err) {
      els.formError.textContent = err.message;
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  }

  // ===================== CONFIGURA??ES =====================
  function openSettings(message = '') {
    els.settingsError.textContent = message || '';
    els.cfgApiUrl.value = state.config.apiUrl || '';
    els.cfgPassword.value = state.config.password || '';
    openModal(els.settingsModal);
  }

  function closeSettings() {
    closeModal(els.settingsModal);
    els.settingsError.textContent = '';
  }

  async function onSaveSettings() {
    const apiUrl = els.cfgApiUrl.value.trim();
    const password = els.cfgPassword.value.trim();
    if (!apiUrl) { els.settingsError.textContent = 'Informe a URL da API.'; return; }
    if (!/^https:\/\/script\.google\.com\//i.test(apiUrl)) {
      els.settingsError.textContent = 'A URL deve come?ar com https://script.google.com/...';
      return;
    }
    if (!password) { els.settingsError.textContent = 'Informe a senha.'; return; }

    state.config.apiUrl = apiUrl;
    state.config.password = password;
    saveConfig(state.config);
    els.settingsError.textContent = '';

    setLoading(true);
    try {
      await api('ping', {});
      showToast('Conectado com sucesso.', 'success');
      closeSettings();
      await loadMeta();
      await loadRecords();
    } catch (err) {
      els.settingsError.textContent = err.message;
      showToast('N?o foi poss?vel conectar.', 'error');
    } finally {
      setLoading(false);
    }
  }

  async function onMigrate() {
    if (!state.config.apiUrl || !state.config.password) {
      els.settingsError.textContent = 'Salve a conex?o antes de normalizar.';
      return;
    }
    const ok = confirm('Normalizar a planilha agora? Isso cria IDs nas linhas que n?o t?m e padroniza PAGO/RETORNO. Use preferencialmente em uma c?pia primeiro.');
    if (!ok) return;
    els.btnMigrate.disabled = true;
    els.btnMigrate.textContent = 'Normalizando...';
    try {
      const res = await api('migrate', {});
      showToast(res.message || 'Planilha normalizada.', 'success');
      await loadRecords();
    } catch (err) {
      showToast(err.message, 'error');
      els.settingsError.textContent = err.message;
    } finally {
      els.btnMigrate.disabled = false;
      els.btnMigrate.textContent = 'Normalizar planilha (criar IDs)';
    }
  }

  // ===================== HELPERS DE UI =====================
  function populateClinicSelects() {
    const clinics = state.clinics.slice().sort((a, b) => a.label.localeCompare(b.label, 'pt-BR'));

    // Filtro
    const currentFilter = els.filterClinic.value || state.filters.clinic;
    els.filterClinic.innerHTML = '<option value="">Todas</option>' + clinics.map(c =>
      `<option value="${escapeAttr(c.key)}">${escapeHtml(c.label)}</option>`
    ).join('');
    if (currentFilter && clinics.some(c => c.key === currentFilter)) {
      els.filterClinic.value = currentFilter;
    }

    // Form
    const currentForm = els.fClinica.value;
    els.fClinica.innerHTML = '<option value="">Selecione...</option>' + clinics.map(c =>
      `<option value="${escapeAttr(c.key)}" data-valor="${c.valor}" data-retorno="${c.retornoValor}">${escapeHtml(c.label)}</option>`
    ).join('');
    if (currentForm && clinics.some(c => c.key === currentForm)) {
      els.fClinica.value = currentForm;
    }
  }

  function getSelectedClinic() {
    const key = els.fClinica.value;
    if (!key) return null;
    return state.clinics.find(c => c.key === key) || null;
  }

  function setClinicSelectValue(value) {
    if (!value) { els.fClinica.value = ''; return; }
    const key = normalizeKey(value);
    // tenta por key
    let opt = Array.from(els.fClinica.options).find(o => o.value === key);
    if (!opt) {
      // tenta por label normalizado
      opt = Array.from(els.fClinica.options).find(o => normalizeKey(o.textContent) === key);
    }
    if (!opt) {
      // tenta mapeamentos conhecidos
      const alias = {
        'ROGER COURA': 'ROGER',
        'ARCA DE NO?': 'ARCA DE NOE',
        'IMP?RIO VET': 'IMPERIO VET',
        'CAT?LICA': 'CATOLICA',
        'PET S?NIOR': 'PET SENIOR'
      };
      const mapped = alias[key] || key;
      opt = Array.from(els.fClinica.options).find(o => o.value === mapped);
    }
    if (opt) els.fClinica.value = opt.value;
    else {
      // adiciona op??o tempor?ria (cl?nica existente na planilha mas fora da lista)
      const temp = document.createElement('option');
      temp.value = key;
      temp.textContent = value;
      els.fClinica.appendChild(temp);
      els.fClinica.value = key;
    }
  }

  function absorbClinicsFromRecords(records) {
    let changed = false;
    records.forEach(r => {
      const key = normalizeKey(r.clinicaKey || r.clinica || '');
      const label = String(r.clinica || '').trim();
      if (!key || !label) return;
      if (!state.clinics.some(c => c.key === key)) {
        state.clinics.push({
          key,
          label,
          sheet: r.sheet || 'OUTROS',
          valor: toNumber(r.valor) || 250,
          retornoValor: 0
        });
        changed = true;
      }
    });
    if (changed) populateClinicSelects();
  }

  function mergeClinics(defaults, fromApi) {
    const map = new Map();
    defaults.forEach(c => map.set(c.key, { ...c }));
    fromApi.forEach(c => {
      if (!c) return;
      const key = normalizeKey(c.key || c.label || '');
      if (!key) return;
      const existing = map.get(key) || {};
      map.set(key, {
        key,
        label: c.label || existing.label || key,
        sheet: c.sheet || existing.sheet || 'OUTROS',
        valor: toNumber(c.valor != null ? c.valor : existing.valor),
        retornoValor: toNumber(c.retornoValor != null ? c.retornoValor : existing.retornoValor)
      });
    });
    return Array.from(map.values());
  }

  function setLoading(on) {
    state.loading = on;
    els.loadingBar.classList.toggle('show', on);
  }

  function setSaving(on) {
    state.saving = on;
    els.btnSave.disabled = on;
    els.btnSave.classList.toggle('loading', on);
    els.btnCancelForm.disabled = on;
    els.btnDelete.disabled = on;
  }

  function openModal(modal) {
    modal.classList.add('show');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }
  function closeModal(modal) {
    modal.classList.remove('show');
    modal.setAttribute('aria-hidden', 'true');
    // S? libera scroll se nenhum outro modal estiver aberto
    if (!document.querySelector('.modal.show')) {
      document.body.style.overflow = '';
    }
  }

  let toastTimer = null;
  function showToast(message, type = '') {
    els.toast.textContent = message;
    els.toast.className = `toast show ${type}`.trim();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.toast.classList.remove('show'); }, 3200);
  }

  // ===================== UTIL =====================
  function loadConfig() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { apiUrl: '', password: '' };
      const parsed = JSON.parse(raw);
      return {
        apiUrl: String(parsed.apiUrl || ''),
        password: String(parsed.password || '')
      };
    } catch {
      return { apiUrl: '', password: '' };
    }
  }
  function saveConfig(cfg) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      apiUrl: String(cfg.apiUrl || ''),
      password: String(cfg.password || '')
    }));
  }

  function currentMonth() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }
  function todayInputDate() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  function toInputDate(v) {
    if (!v) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(v))) return String(v);
    // dd/mm/aaaa
    const m = String(v).match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (m) return `${m[3]}-${m[2]}-${m[1]}`;
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  }
  function fmtDateBR(iso) {
    if (!iso) return '';
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (m) return `${m[3]}/${m[2]}/${m[1]}`;
    // tenta dd/mm/aaaa j?
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(String(iso))) return String(iso);
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`;
  }
  function formatMonthLabel(ym) {
    if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return '';
    const [y, m] = ym.split('-').map(Number);
    const months = ['janeiro','fevereiro','mar?o','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
    return `${months[m - 1]} de ${y}`;
  }
  function toNumber(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    if (v == null) return 0;
    let s = String(v).trim();
    if (!s) return 0;
    s = s.replace(/R\$\s?/gi, '').replace(/\s/g, '');
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    const n = Number(s);
    return isFinite(n) ? n : 0;
  }
  function fmtBRL(v) {
    return toNumber(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  function normalizeText(v) {
    return String(v || '')
      .trim()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ');
  }
  function normalizeKey(v) {
    return normalizeText(v).toUpperCase();
  }
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function escapeAttr(str) {
    return escapeHtml(str).replace(/`/g, '&#96;');
  }
  function debounce(fn, ms) {
    let t = null;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  }
  function makeClientRequestId() {
    return 'req_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
  }
  function isReturnDone(v) {
    const s = normalizeText(v);
    return s.includes('realiz');
  }
  function normalizeProc(v) {
    const s = normalizeText(v);
    if (s.includes('retorno') || s.includes('seguim')) return 'Retorno';
    return 'Consulta';
  }
  function normalizeReturnValue(v) {
    const s = normalizeText(v);
    if (!s) return '';
    if (s.includes('obito')) return '?bito';
    if (s.includes('nao')) return 'N?o realizado';
    if (s.includes('realiz')) return 'Retorno realizado';
    // Se j? for um dos valores conhecidos
    const raw = String(v || '').trim();
    if (['Retorno realizado', 'N?o realizado', '?bito'].includes(raw)) return raw;
    return '';
  }

  // ===================== START =====================
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
