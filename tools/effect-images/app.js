(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const elements = {
    list: byId('item-list'), search: byId('search-items'), modeFilter: byId('mode-filter'), visibleCount: byId('visible-count'),
    allCount: byId('all-count'), loading: byId('loading-state'), error: byId('error-state'),
    detail: byId('detail'), name: byId('item-name'), reason: byId('item-reason'),
    priority: byId('priority-badge'), mode: byId('mode-label'), status: byId('status-label'),
    frameSize: byId('frame-size'), frameCount: byId('frame-count'), gridSize: byId('grid-size'),
    sheetSize: byId('sheet-size'), duration: byId('duration'), referencePanel: byId('reference-panel'), image: byId('reference-image'), imageView: byId('image-view'),
    imageLoading: byId('image-loading'), copyImage: byId('copy-image'), copyPrompt: byId('copy-prompt'),
    originalPanel: byId('original-panel'), originalDownload: byId('original-download'), originalView: byId('original-view'),
    originalImage: byId('original-image'), originalLoading: byId('original-loading'), copyOriginal: byId('copy-original'), originalNote: byId('original-note'),
    copyPromptQuick: byId('copy-prompt-quick'),
    attachmentsPanel: byId('attachments-panel'), attachmentList: byId('attachment-list'),
    prompt: byId('prompt-text'), promptFilename: byId('prompt-filename'), imageDownload: byId('image-download'),
    promptDownload: byId('prompt-download'),
    processedPanel: byId('processed-panel'), processedDownload: byId('processed-download'),
    processedPreviewView: byId('processed-preview-view'), processedPreview: byId('processed-preview'),
    processedLoading: byId('processed-loading'), processedFrameSize: byId('processed-frame-size'),
    processedFrameCount: byId('processed-frame-count'), processedGridSize: byId('processed-grid-size'),
    processedSheetSize: byId('processed-sheet-size'), story: byId('frame-story'), storyCount: byId('frame-story-count'),
    refContext: byId('reference-context'), refSubjects: byId('reference-subjects'),
    sourceList: byId('source-list'), itemId: byId('item-id'), crumbName: byId('crumb-name'),
    topIndex: byId('top-index'), toast: byId('toast'), previous: byId('prev-button'), next: byId('next-button')
  };
  const MODE_LABELS = { static: '정적', once: '일회성 애니메이션', loop: '반복 애니메이션', variants: '정적 변형 모음' };
  const ROLE_LABELS = { caster: '시전자/사용자', actor: '시전자/사용자', target: '적용 대상', style: '효과 스타일', effect: '효과 스타일' };
  let items = [];
  let selectedId = null;
  let priorityFilter = 'all';
  let modeFilter = 'all';
  let toastTimeout;
  let imageReadyId = null;
  let originalReadyId = null;
  let imageBusy = false;
  let textBusy = false;

  function currentItem() { return items.find((item) => item.id === selectedId); }
  function dimensions(value) { return Array.isArray(value) ? `${value[0]} × ${value[1]} px` : '—'; }
  function showToast(message, kind = 'info') {
    window.clearTimeout(toastTimeout);
    elements.toast.textContent = message;
    elements.toast.dataset.kind = kind;
    elements.toast.hidden = false;
    toastTimeout = window.setTimeout(() => { elements.toast.hidden = true; }, 4200);
  }
  function updateCopyButtons() {
    const item = currentItem();
    elements.copyImage.disabled = !item || item.attach_reference === false || imageBusy || imageReadyId !== selectedId;
    elements.copyOriginal.disabled = !item || imageBusy || !item.animation_source || originalReadyId !== selectedId;
    elements.attachmentList.querySelectorAll('button').forEach((button) => { button.disabled = imageBusy; });
    elements.copyPrompt.disabled = !item || textBusy || !elements.prompt.value;
    elements.copyPromptQuick.disabled = elements.copyPrompt.disabled;
  }
  function filteredItems() {
    const query = elements.search.value.trim().toLocaleLowerCase('ko');
    return items.filter((item) => {
      const matchesPriority = priorityFilter === 'all' || item.priority === priorityFilter;
      const matchesMode = modeFilter === 'all' || (modeFilter === 'animated' ? ['once', 'loop'].includes(item.mode) : item.mode === modeFilter);
      const subjects = Array.isArray(item.reference_subjects) ? item.reference_subjects.map((subject) => `${subject.label || ''} ${subject.path || ''}`).join(' ') : '';
      const matchesQuery = !query || `${item.name} ${item.id} ${item.status || '미제작'} ${item.reason || ''} ${item.reference_context || ''} ${subjects}`.toLocaleLowerCase('ko').includes(query);
      return matchesPriority && matchesMode && matchesQuery;
    });
  }
  function renderList() {
    const visible = filteredItems();
    elements.list.replaceChildren();
    elements.visibleCount.textContent = `${visible.length} 항목`;
    if (!visible.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-list';
      empty.textContent = '검색 결과가 없습니다.';
      elements.list.append(empty);
      return;
    }
    visible.forEach((item) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'item-entry';
      button.setAttribute('aria-current', String(item.id === selectedId));
      button.setAttribute('aria-label', `${item.id}, ${item.name}, 우선순위 ${item.priority}`);
      const number = document.createElement('span');
      number.className = 'item-number';
      number.textContent = item.id.split('-', 1)[0];
      const copy = document.createElement('span');
      const name = document.createElement('span');
      name.className = 'item-entry-name';
      name.textContent = item.name;
      const meta = document.createElement('span');
      meta.className = 'item-entry-meta';
      meta.textContent = `${item.frames}프레임 · ${MODE_LABELS[item.mode] || item.mode}`;
      copy.append(name, meta);
      const priority = document.createElement('span');
      priority.className = `priority-mini${item.priority === 'A' ? ' priority-a' : ''}`;
      priority.textContent = item.priority;
      button.append(number, copy, priority);
      button.addEventListener('click', () => selectItem(item.id));
      elements.list.append(button);
    });
  }
  function selectItem(id, updateHash = true) {
    const item = items.find((candidate) => candidate.id === id);
    if (!item) return false;
    selectedId = id;
    imageReadyId = null;
    originalReadyId = null;
    if (updateHash && window.location.hash !== `#${id}`) window.location.hash = id;
    renderList();
    renderDetail(item);
    window.scrollTo(0, 0);
    return true;
  }
  function updateNavigation() {
    const visible = filteredItems();
    const index = visible.findIndex((item) => item.id === selectedId);
    elements.previous.disabled = index <= 0;
    elements.next.disabled = index < 0 || index >= visible.length - 1;
    elements.topIndex.textContent = `${String(Math.max(0, index + 1)).padStart(2, '0')} / ${String(visible.length).padStart(2, '0')}`;
  }
  function applyFilters() {
    const visible = filteredItems();
    if (!visible.length) {
      selectedId = null;
      imageReadyId = null;
      originalReadyId = null;
      elements.prompt.value = '';
      elements.detail.hidden = true;
      elements.error.hidden = true;
      elements.loading.textContent = '조건에 맞는 항목이 없습니다. 검색어나 필터를 바꿔 주세요.';
      elements.loading.hidden = false;
      elements.crumbName.textContent = '검색 결과 없음';
      renderList();
      updateNavigation();
      updateCopyButtons();
      return;
    }
    if (!visible.some((item) => item.id === selectedId)) {
      selectItem(visible[0].id);
      return;
    }
    renderList();
    updateNavigation();
  }
  async function renderProcessedResult(item) {
    const processing = item.processing;
    const outputPath = `processed/${item.id}.png`;
    const previewPath = `previews/${item.id}.gif`;
    const dimensionsValid = Array.isArray(processing && processing.frame_size)
      && processing.frame_size.length === 2
      && processing.frame_size.every((value) => Number.isInteger(value) && value > 0)
      && Number.isInteger(processing.frames) && processing.frames > 0
      && Number.isInteger(processing.columns) && processing.columns > 0
      && Number.isInteger(processing.rows) && processing.rows > 0;
    if (!processing || processing.output !== outputPath || processing.preview !== previewPath || !dimensionsValid) {
      elements.processedPanel.hidden = true;
      return;
    }
    const processedUrl = `/${outputPath}`;
    const previewUrl = `/${previewPath}`;
    elements.processedPanel.hidden = false;
    elements.processedPreview.hidden = true;
    elements.processedLoading.textContent = '가공 결과 확인 중…';
    elements.processedLoading.hidden = false;
    elements.processedDownload.href = processedUrl;
    elements.processedDownload.download = `${item.id}-processed.png`;
    elements.processedPreviewView.href = previewUrl;
    elements.processedFrameSize.textContent = dimensions(processing.frame_size);
    elements.processedFrameCount.textContent = `${processing.frames}장`;
    elements.processedGridSize.textContent = `${processing.columns}열 × ${processing.rows}행`;
    elements.processedSheetSize.textContent = dimensions([
      processing.frame_size[0] * processing.columns,
      processing.frame_size[1] * processing.rows
    ]);
    try {
      const [outputResponse, previewResponse] = await Promise.all([
        fetch(processedUrl, { method: 'HEAD', cache: 'no-store' }),
        fetch(previewUrl, { method: 'HEAD', cache: 'no-store' })
      ]);
      if (selectedId !== item.id) return;
      if (!outputResponse.ok || !previewResponse.ok) throw new Error('Missing processed files');
      elements.processedPreview.onload = () => {
        if (selectedId !== item.id) return;
        elements.processedPreview.hidden = false;
        elements.processedLoading.hidden = true;
      };
      elements.processedPreview.onerror = () => {
        if (selectedId !== item.id) return;
        elements.processedPanel.hidden = true;
      };
      elements.processedPreview.src = previewUrl;
    } catch (_error) {
      if (selectedId === item.id) elements.processedPanel.hidden = true;
    }
  }

  function renderDetail(item) {
    elements.loading.hidden = true;
    elements.error.hidden = true;
    elements.detail.hidden = false;
    elements.crumbName.textContent = item.name;
    elements.name.textContent = item.name;
    elements.reason.textContent = item.reason || '';
    elements.priority.textContent = `${item.priority} ${item.priority === 'A' ? '우선' : '보강'}`;
    elements.priority.className = `priority-badge${item.priority === 'B' ? ' priority-b' : ''}`;
    elements.mode.textContent = MODE_LABELS[item.mode] || item.mode || '—';
    elements.status.textContent = item.status || '미제작';
    elements.frameSize.textContent = dimensions(item.frame_size);
    elements.frameCount.textContent = `${item.frames || 1}장`;
    elements.gridSize.textContent = `${item.columns || 1}열 × ${item.rows || 1}행`;
    elements.sheetSize.textContent = dimensions(item.sheet_size);
    elements.duration.textContent = item.duration_ms ? `${item.duration_ms} ms` : '정적';
    elements.prompt.value = typeof item.prompt_text === 'string' ? item.prompt_text : '';
    elements.promptFilename.textContent = `prompts/${item.id}.txt`;
    elements.promptDownload.href = `/prompts/${encodeURIComponent(item.id)}.txt`;
    renderAttachments(item);
    const hideReference = item.attach_reference === false || Boolean(item.attachments?.length);
    elements.referencePanel.hidden = hideReference;
    elements.imageDownload.href = `/references/${encodeURIComponent(item.id)}.png`;
    elements.imageView.href = elements.imageDownload.href;
    elements.image.alt = `${item.name} 제작 레퍼런스 PNG`;
    elements.image.hidden = true;
    elements.imageLoading.hidden = hideReference;
    elements.imageLoading.textContent = '레퍼런스 불러오는 중…';
    if (hideReference) elements.image.removeAttribute('src');
    else elements.image.src = `/references/${encodeURIComponent(item.id)}.png`;
    const originalUrl = `/originals/${encodeURIComponent(item.id)}.png`;
    elements.originalPanel.hidden = !item.animation_source;
    if (elements.originalNote) {
      if (hideReference) {
        elements.originalNote.textContent = '이 원본 이미지 1장만 첨부하세요. 다른 캐릭터 참고 그림은 첨부하지 않습니다.';
      } else if (item.attach_order === 'original-first') {
        elements.originalNote.textContent = '이 원본을 먼저(1번) 첨부하고, 참고 그림을 두 번째(2번)로 첨부하세요.';
      } else {
        elements.originalNote.textContent = '참고 그림 다음에 이 원본을 첨부하세요.';
      }
    }
    elements.originalImage.hidden = true;
    elements.originalLoading.hidden = !item.animation_source;
    elements.originalLoading.textContent = '일러스트 원본 불러오는 중…';
    elements.originalDownload.href = originalUrl;
    elements.originalDownload.download = item.animation_source?.split('/').pop() || '';
    elements.originalView.href = originalUrl;
    elements.originalImage.alt = `${item.name} 일러스트 원본 PNG`;
    elements.originalImage.onload = () => {
      if (selectedId !== item.id) return;
      originalReadyId = item.id;
      elements.originalImage.hidden = false;
      elements.originalLoading.hidden = true;
      updateCopyButtons();
    };
    elements.originalImage.onerror = () => {
      if (selectedId !== item.id) return;
      originalReadyId = null;
      elements.originalImage.hidden = true;
      elements.originalLoading.hidden = false;
      elements.originalLoading.textContent = '일러스트 원본을 표시할 수 없습니다.';
      updateCopyButtons();
    };
    if (item.animation_source) elements.originalImage.src = originalUrl;
    else elements.originalImage.removeAttribute('src');
    renderProcessedResult(item);
    elements.image.onload = () => {
      if (selectedId !== item.id) return;
      imageReadyId = item.id;
      elements.image.hidden = false;
      elements.imageLoading.hidden = true;
      updateCopyButtons();
    };
    elements.image.onerror = () => {
      if (selectedId !== item.id) return;
      imageReadyId = null;
      elements.image.hidden = true;
      elements.imageLoading.hidden = false;
      elements.imageLoading.textContent = '레퍼런스를 표시할 수 없습니다.';
      updateCopyButtons();
    };
    elements.refContext.replaceChildren();
    const context = typeof item.reference_context === 'string' ? item.reference_context.trim() : '';
    elements.refContext.hidden = !context;
    if (context) elements.refContext.textContent = context;
    elements.refSubjects.replaceChildren();
    const subjects = Array.isArray(item.reference_subjects) ? item.reference_subjects : [];
    elements.refSubjects.hidden = subjects.length === 0;
    subjects.forEach((subject) => {
      if (!subject || typeof subject !== 'object') return;
      const chip = document.createElement('span');
      chip.className = 'subject-chip';
      const label = document.createElement('b');
      label.textContent = subject.label || subject.path || '레퍼런스';
      const role = document.createElement('span');
      role.textContent = ROLE_LABELS[subject.role] || subject.role || '참고';
      chip.append(label, role);
      elements.refSubjects.append(chip);
    });
    elements.story.replaceChildren();
    const story = Array.isArray(item.frames_description) ? item.frames_description : [];
    elements.storyCount.textContent = `${story.length} 단계`;
    story.forEach((description, frameIndex) => {
      const row = document.createElement('li');
      const step = document.createElement('span');
      step.textContent = item.mode === 'variants' ? `변형 ${frameIndex + 1}` : `FRAME ${String(frameIndex + 1).padStart(2, '0')}`;
      row.append(step, document.createTextNode(description));
      elements.story.append(row);
    });
    elements.itemId.textContent = item.id;
    elements.sourceList.textContent = Array.isArray(item.sources) ? item.sources.join(' · ') : '';
    updateNavigation();
    updateCopyButtons();
  }
  function moveSelection(delta) {
    const visible = filteredItems();
    const visibleIndex = visible.findIndex((item) => item.id === selectedId);
    if (visibleIndex < 0) return;
    const next = visible[visibleIndex + delta];
    if (next) selectItem(next.id);
  }
  function renderAttachments(item) {
    const attachments = Array.isArray(item.attachments) ? item.attachments : [];
    elements.attachmentsPanel.hidden = attachments.length === 0;
    elements.attachmentList.replaceChildren(...attachments.map((attachment, index) => {
      const asset = {
        url: `/attachments/${encodeURIComponent(item.id)}/${index + 1}.png`,
        filename: attachment.path.split('/').pop(),
        label: `첨부 ${index + 1}번`
      };
      const row = document.createElement('li');
      const title = document.createElement('b');
      title.textContent = `${index + 1}. ${attachment.label}`;
      const view = document.createElement('a');
      view.className = 'attachment-view';
      view.href = asset.url;
      view.target = '_blank';
      view.rel = 'noreferrer';
      const image = document.createElement('img');
      image.src = asset.url;
      image.alt = attachment.label;
      image.draggable = false;
      view.append(image);
      const actions = document.createElement('div');
      actions.className = 'attachment-actions';
      const copy = document.createElement('button');
      copy.type = 'button';
      copy.className = 'copy-image-button';
      copy.textContent = '이미지 복사';
      copy.addEventListener('click', () => copyAsset(item.id, asset));
      const download = document.createElement('a');
      download.className = 'small-link';
      download.href = asset.url;
      download.download = asset.filename;
      download.textContent = 'PNG 다운로드';
      actions.append(copy, download);
      const description = document.createElement('p');
      description.className = 'attachment-description';
      description.textContent = attachment.description || '';
      row.append(title, view, description, actions);
      return row;
    }));
  }
  function downloadAsset(asset) {
    const link = document.createElement('a');
    link.href = asset.url;
    link.download = asset.filename;
    document.body.append(link);
    link.click();
    link.remove();
  }
  async function copyImage(isOriginal = false) {
    const item = currentItem();
    const readyId = isOriginal ? originalReadyId : imageReadyId;
    if (!item || readyId !== item.id) return;
    await copyAsset(item.id, {
      url: `/${isOriginal ? 'originals' : 'references'}/${encodeURIComponent(item.id)}.png`,
      filename: isOriginal ? item.animation_source.split('/').pop() : `${item.id}.png`,
      label: isOriginal ? '일러스트 원본' : '참고 그림'
    });
  }
  async function copyAsset(requestedId, asset) {
    if (imageBusy) return;
    imageBusy = true;
    updateCopyButtons();
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.write !== 'function' || typeof ClipboardItem === 'undefined') {
        throw new Error('unsupported');
      }
      const blobPromise = fetch(asset.url, { cache: 'no-store' }).then((response) => {
        if (!response.ok) throw new Error('fetch');
        return response.blob();
      }).then((blob) => {
        if (selectedId !== requestedId) throw new Error('selection-changed');
        if (blob.type !== 'image/png') throw new Error('image-type');
        return blob;
      });
      const clipboardWrite = navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]);
      await clipboardWrite;
      if (selectedId === requestedId) showToast(`${asset.label} PNG를 클립보드에 복사했습니다.`);
    } catch (_error) {
      if (selectedId !== requestedId) return;
      downloadAsset(asset);
      showToast('클립보드 이미지 복사를 사용할 수 없어 PNG 다운로드를 요청했습니다.', 'error');
    } finally {
      imageBusy = false;
      updateCopyButtons();
    }
  }
  async function copyPrompt() {
    const item = currentItem();
    if (!item || textBusy || !elements.prompt.value) return;
    const requestedId = item.id;
    const text = elements.prompt.value;
    textBusy = true;
    updateCopyButtons();
    try {
      if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') throw new Error('unsupported');
      await navigator.clipboard.writeText(text);
      if (selectedId === requestedId) showToast('프롬프트 텍스트를 클립보드에 복사했습니다.');
    } catch (_error) {
      if (selectedId !== requestedId) return;
      elements.prompt.focus();
      elements.prompt.select();
      showToast('클립보드에 접근할 수 없습니다. 프롬프트를 선택했으니 Ctrl+C 또는 ⌘C를 눌러 주세요.', 'error');
    } finally {
      textBusy = false;
      updateCopyButtons();
    }
  }
  async function loadItems() {
    try {
      const response = await fetch('/api/items', { cache: 'no-store' });
      if (!response.ok) throw new Error('API request failed');
      const data = await response.json();
      if (!Array.isArray(data.items) || !data.items.length) throw new Error('No items');
      items = data.items;
      elements.allCount.textContent = String(items.length);
      let hashId = '';
      try { hashId = decodeURIComponent(window.location.hash.slice(1)); } catch (_error) { hashId = ''; }
      const initial = items.some((item) => item.id === hashId) ? hashId : items[0].id;
      selectItem(initial, !hashId || initial !== hashId);
    } catch (_error) {
      elements.loading.hidden = true;
      elements.error.hidden = false;
    }
  }

  elements.search.addEventListener('input', applyFilters);
  elements.modeFilter.addEventListener('change', () => { modeFilter = elements.modeFilter.value; applyFilters(); });
  document.querySelectorAll('.filter-chip').forEach((button) => button.addEventListener('click', () => {
    priorityFilter = button.dataset.priority;
    document.querySelectorAll('.filter-chip').forEach((chip) => {
      const active = chip === button;
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
    applyFilters();
  }));
  elements.previous.addEventListener('click', () => moveSelection(-1));
  elements.next.addEventListener('click', () => moveSelection(1));
  elements.copyImage.addEventListener('click', () => copyImage());
  elements.copyOriginal.addEventListener('click', () => copyImage(true));
  elements.copyPrompt.addEventListener('click', copyPrompt);
  elements.copyPromptQuick.addEventListener('click', copyPrompt);
  window.addEventListener('hashchange', () => {
    let id;
    try { id = decodeURIComponent(window.location.hash.slice(1)); } catch (_error) { return; }
    if (!id || id === selectedId || !items.some((item) => item.id === id)) return;
    if (!filteredItems().some((item) => item.id === id)) {
      elements.search.value = '';
      elements.modeFilter.value = 'all';
      modeFilter = 'all';
      priorityFilter = 'all';
      document.querySelectorAll('.filter-chip').forEach((chip) => {
        const active = chip.dataset.priority === 'all';
        chip.classList.toggle('is-active', active);
        chip.setAttribute('aria-pressed', String(active));
      });
    }
    selectItem(id, false);
  });
  window.addEventListener('keydown', (event) => {
    const target = event.target;
    const editing = target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
    if (editing) {
      if (event.key === '/' && target !== elements.search) return;
      if (event.key === '/' && target === elements.search) return;
      return;
    }
    if (event.key === 'ArrowLeft') { event.preventDefault(); moveSelection(-1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); moveSelection(1); }
    if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey) { event.preventDefault(); elements.search.focus(); }
  });
  loadItems();
})();
