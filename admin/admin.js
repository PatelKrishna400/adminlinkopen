(function (global) {
    'use strict';

    const Shared = global.LinkOpenerShared;
    if (!Shared) return;

    Shared.initTelegramWebApp();
    Shared.initFirebase();

    let adminData = Shared.loadAdminDataLocal();
    let userProgress = Shared.loadUserProgress();
    let analyticsSummary = Shared.summarizeAnalytics(Shared.loadAnalyticsLocal());
    let adminTasksPage = 1;
    let adminAudioPage = 1;
    let adminVideoPage = 1;
    let adminLinksPage = 1;
    let adminAdsPage = 1;
    let adminImagesPage = 1;
    let editingTaskId = null;
    let editingAudioId = null;
    let editingVideoId = null;
    let editingLinkId = null;
    let editingAdId = null;
    let editingImageId = null;

    function getCurrentPage() {
        return (document.body && document.body.dataset && document.body.dataset.page) || 'tasks';
    }

    function renderCurrentPage() {
        const page = getCurrentPage();
        if (page === 'dashboard') {
            renderAdminDashboard();
        } else if (page === 'tasks') {
            renderStarBannerForm();
            renderAdminTasks();
        } else if (page === 'audio') {
            renderAdminAudioTasks();
        } else if (page === 'video') {
            renderAdminVideoTasks();
        } else if (page === 'links') {
            renderAdminLinks();
        } else if (page === 'ads') {
            renderAdminAds();
        } else if (page === 'images') {
            renderAdminImages();
        }
    }

    // Star Earning Task Banner Editor (Firebase + Local Cache)
    function renderStarBannerForm() {
        const banner = adminData.starBanner || Shared.DEFAULT_STAR_BANNER;
        const badgeEl = document.getElementById('banner-badge-input');
        const titleEl = document.getElementById('banner-title-input');
        const subEl = document.getElementById('banner-subtitle-input');
        const giftTitleEl = document.getElementById('banner-gift-title-input');
        const giftSubEl = document.getElementById('banner-gift-subtitle-input');

        if (badgeEl) badgeEl.value = banner.badge || '';
        if (titleEl) titleEl.value = banner.title || '';
        if (subEl) subEl.value = banner.subtitle || '';
        if (giftTitleEl) giftTitleEl.value = banner.giftTitle || '';
        if (giftSubEl) giftSubEl.value = banner.giftSubtitle || '';
    }

    async function runRemoteSync(remotePromise, okMsg, errMsg, okType = 'success') {
        try {
            await remotePromise;
            updateFirebaseSyncUI('firebase', null);
            Shared.showToast(okMsg, okType);
        } catch (err) {
            updateFirebaseSyncUI('error', err);
            Shared.showToast(errMsg, 'error');
        }
    }

    async function saveStarBannerSettings() {
        const badgeEl = document.getElementById('banner-badge-input');
        const titleEl = document.getElementById('banner-title-input');
        const subEl = document.getElementById('banner-subtitle-input');
        const giftTitleEl = document.getElementById('banner-gift-title-input');
        const giftSubEl = document.getElementById('banner-gift-subtitle-input');

        const nextBanner = Shared.normalizeStarBanner({
            badge: badgeEl ? badgeEl.value : '',
            title: titleEl ? titleEl.value : '',
            subtitle: subEl ? subEl.value : '',
            giftTitle: giftTitleEl ? giftTitleEl.value : '',
            giftSubtitle: giftSubEl ? giftSubEl.value : ''
        });

        adminData.starBanner = nextBanner;
        adminData = Shared.saveAdminDataLocal(adminData);
        renderStarBannerForm();

        await runRemoteSync(
            Shared.saveStarBannerToFirebase(nextBanner),
            'Star Task Banner saved to Firebase!',
            'Saved locally (Firebase write denied or offline)'
        );
    }

    async function resetStarBannerSettings() {
        adminData.starBanner = { ...Shared.DEFAULT_STAR_BANNER };
        adminData = Shared.saveAdminDataLocal(adminData);
        renderStarBannerForm();

        await runRemoteSync(
            Shared.saveStarBannerToFirebase(adminData.starBanner),
            'Banner reset to default',
            'Reset locally (Firebase error)',
            'info'
        );
    }

    // Shared CRUD + Edit Helpers for Star Tasks & Audio Tasks
    const TASK_CONFIG = {
        tasks: {
            dataKey: 'tasks',
            idPrefix: 'tsk_',
            codePrefix: 'star-',
            titleInput: 'new-task-title',
            urlInput: 'new-task-url',
            codeInput: 'new-task-code',
            headingEl: 'task-form-heading',
            submitBtn: 'btn-add-task',
            cancelBtn: 'btn-cancel-edit-task',
            listEl: 'admin-tasks-list',
            countEl: 'admin-tasks-count',
            paginationEl: 'admin-tasks-pagination',
            addHeading: 'Add Star Task (+50 Stars)',
            editHeading: 'Edit Star Task (+50 Stars)',
            addBtnLabel: 'Add Star Task',
            editBtnLabel: 'Update Star Task',
            emptyMsg: 'No tasks yet. Add your first task above.',
            metaSuffix: '+50 ★',
            editAttr: 'data-edit-task',
            deleteAttr: 'data-delete-task',
            saveRemote: t => Shared.saveTaskToFirebase(t),
            deleteRemote: id => Shared.deleteTaskFromFirebase(id),
            getEditId: () => editingTaskId,
            setEditId: v => { editingTaskId = v; },
            getPage: () => adminTasksPage,
            setPage: v => { adminTasksPage = v; }
        },
        audio: {
            dataKey: 'audioTasks',
            idPrefix: 'aud_',
            codePrefix: 'aud-',
            titleInput: null,
            urlInput: 'new-audio-url',
            codeInput: 'new-audio-code',
            headingEl: 'audio-form-heading',
            submitBtn: 'btn-add-audio-task',
            cancelBtn: 'btn-cancel-edit-audio',
            listEl: 'admin-audio-list',
            countEl: 'admin-audio-count',
            paginationEl: 'admin-audio-pagination',
            addHeading: 'Add Audio Task (Steps 2-4)',
            editHeading: 'Edit Audio Task (Steps 2-4)',
            addBtnLabel: 'Add Audio Task',
            editBtnLabel: 'Update Audio Task',
            emptyMsg: 'No audio tasks yet. Add at least 3 audio links & codes above.',
            metaSuffix: 'Random Audio',
            editAttr: 'data-edit-audio',
            deleteAttr: 'data-delete-audio',
            saveRemote: t => Shared.saveAudioTaskToFirebase(t),
            deleteRemote: id => Shared.deleteAudioTaskFromFirebase(id),
            getEditId: () => editingAudioId,
            setEditId: v => { editingAudioId = v; },
            getPage: () => adminAudioPage,
            setPage: v => { adminAudioPage = v; }
        },
        video: {
            dataKey: 'videoTasks',
            idPrefix: 'vid_',
            codePrefix: 'vid-',
            titleInput: null,
            urlInput: 'new-video-url',
            codeInput: 'new-video-code',
            headingEl: 'video-form-heading',
            submitBtn: 'btn-add-video-task',
            cancelBtn: 'btn-cancel-edit-video',
            listEl: 'admin-video-list',
            countEl: 'admin-video-count',
            paginationEl: 'admin-video-pagination',
            addHeading: 'Add Video Task (Steps 2-4)',
            editHeading: 'Edit Video Task (Steps 2-4)',
            addBtnLabel: 'Add Video Task',
            editBtnLabel: 'Update Video Task',
            emptyMsg: 'No video tasks yet. Add at least 3 video links & codes above.',
            metaSuffix: 'Random Video',
            editAttr: 'data-edit-video',
            deleteAttr: 'data-delete-video',
            saveRemote: t => Shared.saveVideoTaskToFirebase(t),
            deleteRemote: id => Shared.deleteVideoTaskFromFirebase(id),
            getEditId: () => editingVideoId,
            setEditId: v => { editingVideoId = v; },
            getPage: () => adminVideoPage,
            setPage: v => { adminVideoPage = v; }
        }
    };

    function generateManagedTaskCode(type) {
        const cfg = TASK_CONFIG[type];
        const code = cfg.codePrefix + Math.floor(100 + Math.random() * 900);
        const input = document.getElementById(cfg.codeInput);
        if (input) input.value = code;
    }

    function resetManagedTaskForm(type) {
        const cfg = TASK_CONFIG[type];
        cfg.setEditId(null);
        const titleEl = cfg.titleInput ? document.getElementById(cfg.titleInput) : null;
        const urlEl = document.getElementById(cfg.urlInput);
        const codeEl = document.getElementById(cfg.codeInput);
        const headingEl = document.getElementById(cfg.headingEl);
        const submitBtn = document.getElementById(cfg.submitBtn);
        const cancelBtn = document.getElementById(cfg.cancelBtn);

        if (titleEl) titleEl.value = '';
        if (urlEl) urlEl.value = '';
        if (codeEl) codeEl.value = '';
        if (headingEl) headingEl.textContent = cfg.addHeading;
        if (submitBtn) submitBtn.textContent = cfg.addBtnLabel;
        if (cancelBtn) cancelBtn.classList.add('hidden');
    }

    function startEditManagedTask(type, itemId) {
        const cfg = TASK_CONFIG[type];
        const list = adminData[cfg.dataKey] || [];
        const item = list.find(t => t.id === itemId);
        if (!item) return;

        cfg.setEditId(item.id);
        const titleEl = cfg.titleInput ? document.getElementById(cfg.titleInput) : null;
        const urlEl = document.getElementById(cfg.urlInput);
        const codeEl = document.getElementById(cfg.codeInput);
        const headingEl = document.getElementById(cfg.headingEl);
        const submitBtn = document.getElementById(cfg.submitBtn);
        const cancelBtn = document.getElementById(cfg.cancelBtn);
        const mainEl = document.getElementById('admin-main');

        if (titleEl) titleEl.value = item.title || '';
        if (urlEl) urlEl.value = item.url || '';
        if (codeEl) codeEl.value = item.code || '';
        if (headingEl) headingEl.textContent = cfg.editHeading;
        if (submitBtn) submitBtn.textContent = cfg.editBtnLabel;
        if (cancelBtn) cancelBtn.classList.remove('hidden');
        if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'smooth' });
        renderManagedTasks(type);
    }

    async function addOrUpdateManagedTask(type) {
        const cfg = TASK_CONFIG[type];
        const titleEl = cfg.titleInput ? document.getElementById(cfg.titleInput) : null;
        const urlEl = document.getElementById(cfg.urlInput);
        const codeEl = document.getElementById(cfg.codeInput);

        const title = titleEl ? titleEl.value.trim() : '';
        const url = urlEl ? urlEl.value.trim() : '';
        const code = codeEl ? codeEl.value.trim() : '';

        if ((cfg.titleInput && !title) || !url || !code) {
            Shared.showToast(cfg.titleInput ? 'Fill Title, URL, and Code' : 'Fill URL and Verify Code', 'error');
            return;
        }
        if (!Shared.isHttpUrl(url)) {
            Shared.showToast('URL must start with http:// or https://', 'error');
            return;
        }

        const list = adminData[cfg.dataKey] || [];
        let targetItem;
        const editId = cfg.getEditId();
        const wasEdit = Boolean(editId);

        if (wasEdit) {
            targetItem = list.find(t => t.id === editId);
            if (targetItem) {
                if (cfg.titleInput) targetItem.title = title;
                targetItem.url = url;
                targetItem.code = code;
                targetItem.updatedAt = Date.now();
            }
        }

        if (!targetItem) {
            targetItem = {
                id: cfg.idPrefix + Date.now(),
                url,
                code,
                createdAt: Date.now(),
                updatedAt: Date.now()
            };
            if (cfg.titleInput) targetItem.title = title;
            list.unshift(targetItem);
            adminData[cfg.dataKey] = list;
        }

        adminData = Shared.saveAdminDataLocal(adminData);
        resetManagedTaskForm(type);
        renderManagedTasks(type);

        await runRemoteSync(
            cfg.saveRemote(targetItem),
            wasEdit ? 'Updated in Firebase!' : 'Saved to Firebase!',
            'Saved locally (Firebase write error)'
        );
    }

    async function deleteManagedTask(type, itemId) {
        const cfg = TASK_CONFIG[type];
        if (cfg.getEditId() === itemId) {
            resetManagedTaskForm(type);
        }
        adminData[cfg.dataKey] = (adminData[cfg.dataKey] || []).filter(t => t.id !== itemId);
        adminData = Shared.saveAdminDataLocal(adminData);
        renderManagedTasks(type);

        await runRemoteSync(
            cfg.deleteRemote(itemId),
            'Task removed',
            'Removed locally (Firebase delete error)',
            'info'
        );
    }

    function renderManagedTasks(type) {
        const cfg = TASK_CONFIG[type];
        const listEl = document.getElementById(cfg.listEl);
        const countEl = document.getElementById(cfg.countEl);
        const paginationEl = document.getElementById(cfg.paginationEl);
        if (!listEl || !countEl || !paginationEl) return;

        const items = adminData[cfg.dataKey] || [];
        countEl.textContent = items.length;
        listEl.innerHTML = '';

        if (items.length === 0) {
            listEl.innerHTML = `<div class="text-[11px] font-bold text-slate-400 text-center py-2">${cfg.emptyMsg}</div>`;
            paginationEl.innerHTML = '';
            return;
        }

        const totalPages = Math.max(1, Math.ceil(items.length / Shared.ITEMS_PER_PAGE));
        let curPage = cfg.getPage();
        if (curPage > totalPages) {
            curPage = totalPages;
            cfg.setPage(curPage);
        }
        const startIdx = (curPage - 1) * Shared.ITEMS_PER_PAGE;
        const slice = items.slice(startIdx, startIdx + Shared.ITEMS_PER_PAGE);

        slice.forEach(task => {
            const row = document.createElement('div');
            const isEditing = cfg.getEditId() === task.id;
            row.className = `glass-subcard rounded-xl p-2 flex items-center justify-between gap-2 ${isEditing ? 'admin-edit-highlight' : ''}`;
            const safeId = Shared.escapeHtml(task.id);
            const infoHTML = cfg.titleInput
                ? `<div class="text-xs font-extrabold text-slate-900 truncate">${Shared.escapeHtml(task.title)}</div>
                   <div class="text-[10px] font-bold text-orange-600">Code: ${Shared.escapeHtml(task.code)} • ${cfg.metaSuffix}</div>`
                : `<div class="text-xs font-extrabold text-orange-600 truncate">Code: ${Shared.escapeHtml(task.code)}</div>
                   <div class="text-[10px] font-medium text-slate-600 truncate">${Shared.escapeHtml(task.url)}</div>`;
            row.innerHTML = `
                <div class="min-w-0 flex-1 leading-tight">
                    ${infoHTML}
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    <button type="button" ${cfg.editAttr}="${safeId}" title="Edit" class="glass-btn glass-btn-green bg-green-600 text-white w-7 h-7 rounded-lg flex items-center justify-center">
                        <i class="fa-solid fa-pen-to-square text-[10px]"></i>
                    </button>
                    <button type="button" ${cfg.deleteAttr}="${safeId}" title="Delete" class="glass-btn glass-btn-tint-green bg-emerald-100 text-green-800 w-7 h-7 rounded-lg flex items-center justify-center">
                        <i class="fa-solid fa-trash text-[10px]"></i>
                    </button>
                </div>
            `;
            listEl.appendChild(row);
        });

        Shared.renderPaginationControls(paginationEl, items.length, curPage, (newPage) => {
            cfg.setPage(newPage);
            renderManagedTasks(type);
        }, 'glass-btn-tint-green');
    }

    function resetTaskEditForm() { resetManagedTaskForm('tasks'); }
    function resetAudioEditForm() { resetManagedTaskForm('audio'); }
    function resetVideoEditForm() { resetManagedTaskForm('video'); }
    function renderAdminTasks() { renderManagedTasks('tasks'); }
    function renderAdminAudioTasks() { renderManagedTasks('audio'); }
    function renderAdminVideoTasks() { renderManagedTasks('video'); }

    // Protected Links CRUD + Edit + Eye View Counter (Supports codes like trsd-36, 235353, 235ew4)
    function generateRandomLinkCode() {
        const patterns = [
            () => {
                const letters = 'abcdefghjkmnpqrstuvwxyz';
                let prefix = '';
                for (let i = 0; i < 4; i++) prefix += letters.charAt(Math.floor(Math.random() * letters.length));
                return `${prefix}-${Math.floor(10 + Math.random() * 89)}`;
            },
            () => String(Math.floor(100000 + Math.random() * 899999)),
            () => {
                const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
                let code = '';
                for (let i = 0; i < 6; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
                return code;
            }
        ];
        const pick = patterns[Math.floor(Math.random() * patterns.length)];
        const input = document.getElementById('new-link-code');
        if (input) input.value = pick();
    }

    function resetLinkEditForm() {
        editingLinkId = null;
        const urlEl = document.getElementById('new-link-url');
        const codeEl = document.getElementById('new-link-code');
        const stepTypeEl = document.getElementById('new-link-step-type');
        const headingEl = document.getElementById('link-form-heading');
        const submitBtn = document.getElementById('btn-add-link');
        const cancelBtn = document.getElementById('btn-cancel-edit-link');

        if (urlEl) urlEl.value = '';
        if (codeEl) codeEl.value = '';
        if (stepTypeEl) stepTypeEl.value = 'audio';
        if (headingEl) headingEl.textContent = 'Add Protected Link';
        if (submitBtn) submitBtn.textContent = 'Save Link & Code';
        if (cancelBtn) cancelBtn.classList.add('hidden');
    }

    function startEditAdminLink(linkId) {
        const item = adminData.links.find(l => l.id === linkId);
        if (!item) return;

        editingLinkId = item.id;
        const urlEl = document.getElementById('new-link-url');
        const codeEl = document.getElementById('new-link-code');
        const stepTypeEl = document.getElementById('new-link-step-type');
        const headingEl = document.getElementById('link-form-heading');
        const submitBtn = document.getElementById('btn-add-link');
        const cancelBtn = document.getElementById('btn-cancel-edit-link');
        const mainEl = document.getElementById('admin-main');

        if (urlEl) urlEl.value = item.url || '';
        if (codeEl) codeEl.value = item.code || '';
        if (stepTypeEl) stepTypeEl.value = item.stepType || 'audio';
        if (headingEl) headingEl.textContent = 'Edit Protected Link';
        if (submitBtn) submitBtn.textContent = 'Update Link & Code';
        if (cancelBtn) cancelBtn.classList.remove('hidden');
        if (mainEl) mainEl.scrollTo({ top: 0, behavior: 'smooth' });
        renderAdminLinks();
    }

    async function addOrUpdateAdminLink() {
        const urlEl = document.getElementById('new-link-url');
        const codeEl = document.getElementById('new-link-code');
        const stepTypeEl = document.getElementById('new-link-step-type');

        const url = urlEl ? urlEl.value.trim() : '';
        const code = codeEl ? codeEl.value.trim() : '';
        const stepType = stepTypeEl ? stepTypeEl.value : 'audio';

        if (!url || !code) {
            Shared.showToast('Enter both Link URL and Code', 'error');
            return;
        }
        if (!Shared.isHttpUrl(url)) {
            Shared.showToast('Destination URL must start with http:// or https://', 'error');
            return;
        }

        const cleanLower = code.toLowerCase();
        const duplicate = adminData.links.some(
            l => (l.code || '').trim().toLowerCase() === cleanLower && l.id !== editingLinkId
        );
        if (duplicate) {
            Shared.showToast('Code already exists! Generate another', 'error');
            return;
        }

        let targetLink;
        const wasEdit = Boolean(editingLinkId);

        if (wasEdit) {
            targetLink = adminData.links.find(l => l.id === editingLinkId);
            if (targetLink) {
                targetLink.url = url;
                targetLink.code = code;
                targetLink.stepType = stepType;
                targetLink.updatedAt = Date.now();
            }
        }

        if (!targetLink) {
            targetLink = {
                id: 'lnk_' + Date.now(),
                url,
                code,
                stepType,
                openCount: 0,
                createdAt: Date.now(),
                updatedAt: Date.now()
            };
            adminData.links.unshift(targetLink);
        }

        adminData = Shared.saveAdminDataLocal(adminData);
        resetLinkEditForm();
        renderAdminLinks();

        await runRemoteSync(
            Shared.saveLinkToFirebase(targetLink, wasEdit),
            wasEdit ? `Link updated (${code})` : `Link saved (${code})`,
            'Saved locally (Firebase write error)'
        );
    }

    async function deleteAdminLink(linkId) {
        if (editingLinkId === linkId) {
            resetLinkEditForm();
        }
        adminData.links = adminData.links.filter(l => l.id !== linkId);
        adminData = Shared.saveAdminDataLocal(adminData);
        renderAdminLinks();

        await runRemoteSync(
            Shared.deleteLinkFromFirebase(linkId),
            'Link deleted',
            'Deleted locally (Firebase delete error)',
            'info'
        );
    }

    function renderAdminLinks() {
        const listEl = document.getElementById('admin-links-list');
        const countEl = document.getElementById('admin-links-count');
        const totalOpensEl = document.getElementById('admin-links-total-opens');
        const paginationEl = document.getElementById('admin-links-pagination');
        if (!listEl || !countEl || !paginationEl) return;

        countEl.textContent = adminData.links.length;
        if (totalOpensEl) {
            const totalOpens = adminData.links.reduce((sum, item) => sum + (item.openCount || 0), 0);
            totalOpensEl.textContent = totalOpens;
        }
        listEl.innerHTML = '';

        if (adminData.links.length === 0) {
            listEl.innerHTML = '<div class="text-[11px] font-bold text-slate-400 text-center py-2">No links saved yet. Add your first link above.</div>';
            paginationEl.innerHTML = '';
            return;
        }

        const totalPages = Math.max(1, Math.ceil(adminData.links.length / Shared.ITEMS_PER_PAGE));
        if (adminLinksPage > totalPages) adminLinksPage = totalPages;
        const startIdx = (adminLinksPage - 1) * Shared.ITEMS_PER_PAGE;
        const slice = adminData.links.slice(startIdx, startIdx + Shared.ITEMS_PER_PAGE);

        slice.forEach(item => {
            const row = document.createElement('div');
            const isEditing = editingLinkId === item.id;
            row.className = `glass-subcard rounded-xl p-2 flex items-center justify-between gap-2 ${isEditing ? 'admin-edit-highlight' : ''}`;
            const safeId = Shared.escapeHtml(item.id);
            const opens = typeof item.openCount === 'number' ? item.openCount : 0;
            const stepType = Shared.escapeHtml((item.stepType || 'audio').toUpperCase());
            row.innerHTML = `
                <div class="min-w-0 flex-1 leading-tight">
                    <div class="flex items-center gap-1.5">
                        <span class="text-xs font-extrabold text-orange-600 tracking-wide truncate">${Shared.escapeHtml(item.code)}</span>
                        <span class="glass-pill-orange px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase">${stepType}</span>
                    </div>
                    <div class="text-[10px] font-medium text-slate-600 truncate">${Shared.escapeHtml(item.url)}</div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    <span title="Link Views" data-link-views="${safeId}" class="glass-pill-orange px-2 py-1 rounded-lg text-[10px] font-extrabold flex items-center gap-1">
                        <i class="fa-solid fa-eye text-[9px]"></i>
                        <span>${opens}</span>
                        <span class="text-[9px] font-bold opacity-85">${opens === 1 ? 'view' : 'views'}</span>
                    </span>
                    <button type="button" data-edit-link="${safeId}" title="Edit Link" class="glass-btn glass-btn-green bg-green-600 text-white w-7 h-7 rounded-lg flex items-center justify-center">
                        <i class="fa-solid fa-pen-to-square text-[10px]"></i>
                    </button>
                    <button type="button" data-delete-link="${safeId}" title="Delete Link" class="glass-btn glass-btn-tint-green bg-emerald-100 text-green-800 w-7 h-7 rounded-lg flex items-center justify-center">
                        <i class="fa-solid fa-trash text-[10px]"></i>
                    </button>
                </div>
            `;
            listEl.appendChild(row);
        });

        Shared.renderPaginationControls(paginationEl, adminData.links.length, adminLinksPage, (newPage) => {
            adminLinksPage = newPage;
            renderAdminLinks();
        }, 'glass-btn-tint-green');
    }

    // Ads Manager (Firebase + Local Cache)
    function resetAdEditForm() {
        editingAdId = null;
        const titleInput = document.getElementById('new-ad-title');
        const urlInput = document.getElementById('new-ad-url');
        const codeInput = document.getElementById('new-ad-code');
        const placementSelect = document.getElementById('new-ad-placement');
        const activeCheck = document.getElementById('new-ad-active');
        const headingEl = document.getElementById('ad-form-heading');
        const submitBtn = document.getElementById('btn-add-ad');
        const cancelBtn = document.getElementById('btn-cancel-edit-ad');

        if (titleInput) titleInput.value = '';
        if (urlInput) urlInput.value = '';
        if (codeInput) codeInput.value = '';
        if (placementSelect) placementSelect.value = 'direct';
        if (activeCheck) activeCheck.checked = true;
        if (headingEl) headingEl.textContent = 'Add Ad Link';
        if (submitBtn) submitBtn.textContent = 'Save Ad';
        if (cancelBtn) cancelBtn.classList.add('hidden');
    }

    function startEditAdminAd(adId) {
        const list = adminData.ads || [];
        const ad = list.find(item => item.id === adId);
        if (!ad) return;

        editingAdId = ad.id;
        const titleInput = document.getElementById('new-ad-title');
        const urlInput = document.getElementById('new-ad-url');
        const codeInput = document.getElementById('new-ad-code');
        const placementSelect = document.getElementById('new-ad-placement');
        const activeCheck = document.getElementById('new-ad-active');
        const headingEl = document.getElementById('ad-form-heading');
        const submitBtn = document.getElementById('btn-add-ad');
        const cancelBtn = document.getElementById('btn-cancel-edit-ad');

        if (titleInput) titleInput.value = ad.title;
        if (urlInput) urlInput.value = ad.url;
        if (codeInput) codeInput.value = ad.code || '';
        if (placementSelect) placementSelect.value = ad.placement || 'direct';
        if (activeCheck) activeCheck.checked = ad.active !== false;
        if (headingEl) headingEl.textContent = 'Edit Ad Link';
        if (submitBtn) submitBtn.textContent = 'Update Ad';
        if (cancelBtn) cancelBtn.classList.remove('hidden');

        renderAdminAds();
    }

    function addOrUpdateAdminAd() {
        const titleInput = document.getElementById('new-ad-title');
        const urlInput = document.getElementById('new-ad-url');
        const codeInput = document.getElementById('new-ad-code');
        const placementSelect = document.getElementById('new-ad-placement');
        const activeCheck = document.getElementById('new-ad-active');

        const title = titleInput ? titleInput.value.trim() : '';
        const url = urlInput ? urlInput.value.trim() : '';
        const code = codeInput ? codeInput.value.trim() : '';
        const placement = placementSelect ? placementSelect.value : 'direct';
        const active = activeCheck ? activeCheck.checked : true;

        if (!title || !url) {
            Shared.showToast('Enter Ad Title and Ad URL', 'error');
            return;
        }
        if (!Shared.isHttpUrl(url)) {
            Shared.showToast('Ad URL must start with http:// or https://', 'error');
            return;
        }

        const wasEdit = Boolean(editingAdId);
        let targetAd = null;
        adminData.ads = adminData.ads || [];

        if (wasEdit) {
            const idx = adminData.ads.findIndex(item => item.id === editingAdId);
            if (idx === -1) {
                resetAdEditForm();
                Shared.showToast('Ad no longer exists', 'error');
                return;
            }
            targetAd = {
                ...adminData.ads[idx],
                title,
                url,
                code,
                placement,
                active,
                updatedAt: Date.now()
            };
            adminData.ads[idx] = targetAd;
        } else {
            targetAd = {
                id: `ad_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                title,
                url,
                code,
                placement,
                active,
                createdAt: Date.now(),
                updatedAt: Date.now()
            };
            adminData.ads.unshift(targetAd);
            adminAdsPage = 1;
        }

        resetAdEditForm();
        renderAdminAds();
        persistAdminSync(
            () => Shared.saveAdToFirebase(targetAd),
            wasEdit ? 'Ad updated in Firebase!' : 'Ad saved to Firebase!',
            'Saved locally (Firebase write error)'
        );
    }

    function toggleAdminAdActive(adId) {
        const list = adminData.ads || [];
        const idx = list.findIndex(item => item.id === adId);
        if (idx === -1) return;
        const nextAd = {
            ...list[idx],
            active: list[idx].active === false,
            updatedAt: Date.now()
        };
        adminData.ads[idx] = nextAd;
        renderAdminAds();
        persistAdminSync(
            () => Shared.saveAdToFirebase(nextAd),
            nextAd.active ? 'Ad activated' : 'Ad paused',
            'Updated locally (Firebase error)'
        );
    }

    function deleteAdminAd(adId) {
        adminData.ads = (adminData.ads || []).filter(item => item.id !== adId);
        if (editingAdId === adId) resetAdEditForm();
        renderAdminAds();
        persistAdminSync(
            () => Shared.deleteAdFromFirebase(adId),
            'Ad deleted from Firebase',
            'Deleted locally (Firebase delete error)'
        );
    }

    function importDefaultAds() {
        const existingUrls = new Set((adminData.ads || []).map(a => a.url));
        const toAdd = (Shared.AD_LINKS_POOL || []).filter(u => !existingUrls.has(u));
        if (!toAdd.length) {
            Shared.showToast('Default ad pool already imported', 'info');
            return;
        }
        adminData.ads = adminData.ads || [];
        const now = Date.now();
        toAdd.forEach((url, i) => {
            const adObj = {
                id: `ad_${now}_${i}_${Math.random().toString(36).slice(2, 5)}`,
                title: `Direct Ad #${adminData.ads.length + 1}`,
                url,
                placement: 'direct',
                active: true,
                createdAt: now - i,
                updatedAt: now
            };
            adminData.ads.push(adObj);
            Shared.saveAdToFirebase(adObj).catch(() => {});
        });
        adminData = Shared.saveAdminDataLocal(adminData);
        renderAdminAds();
        Shared.showToast(`Imported ${toAdd.length} default ads!`, 'success');
    }

    function renderAdminAds() {
        const listEl = document.getElementById('admin-ads-list');
        const countEl = document.getElementById('admin-ads-count');
        const activeCountEl = document.getElementById('admin-ads-active-count');
        const paginationEl = document.getElementById('admin-ads-pagination');
        if (!listEl) return;

        const ads = adminData.ads || [];
        const activeTotal = ads.filter(a => a.active !== false).length;
        if (countEl) countEl.textContent = String(ads.length);
        if (activeCountEl) activeCountEl.textContent = String(activeTotal);

        listEl.innerHTML = '';
        if (!ads.length) {
            listEl.innerHTML = `<div class="glass-subcard rounded-xl p-3 text-center text-[11px] font-semibold text-slate-500">No ads added yet. Add an ad or import default pool.</div>`;
            if (paginationEl) paginationEl.innerHTML = '';
            return;
        }

        const totalPages = Math.max(1, Math.ceil(ads.length / Shared.ITEMS_PER_PAGE));
        if (adminAdsPage > totalPages) adminAdsPage = totalPages;
        const start = (adminAdsPage - 1) * Shared.ITEMS_PER_PAGE;
        const pageItems = ads.slice(start, start + Shared.ITEMS_PER_PAGE);

        pageItems.forEach(item => {
            const row = document.createElement('div');
            const isEditing = editingAdId === item.id;
            const isActive = item.active !== false;
            row.className = `glass-subcard rounded-xl p-2 flex items-center justify-between gap-2 ${isEditing ? 'admin-edit-highlight' : ''}`;
            const safeId = Shared.escapeHtml(item.id);
            row.innerHTML = `
                <div class="min-w-0 flex-1 leading-tight">
                    <div class="flex items-center gap-1.5">
                        <span class="text-xs font-extrabold text-slate-900 truncate">${Shared.escapeHtml(item.title)}</span>
                        <span class="glass-pill-orange px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase">${Shared.escapeHtml(item.placement || 'direct')}</span>
                    </div>
                    <div class="text-[10px] font-medium text-slate-600 truncate mt-0.5">${Shared.escapeHtml(item.url)}</div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    <button type="button" data-toggle-ad="${safeId}" title="${isActive ? 'Pause Ad' : 'Activate Ad'}" class="glass-btn ${isActive ? 'glass-btn-green bg-green-600 text-white' : 'glass-btn-tint-green bg-slate-100 text-slate-600'} px-2 h-7 rounded-lg text-[10px] font-extrabold">
                        ${isActive ? 'Active' : 'Paused'}
                    </button>
                    <button type="button" data-edit-ad="${safeId}" title="Edit Ad" class="glass-btn glass-btn-green bg-green-600 text-white w-7 h-7 rounded-lg flex items-center justify-center">
                        <i class="fa-solid fa-pen-to-square text-[10px]"></i>
                    </button>
                    <button type="button" data-delete-ad="${safeId}" title="Delete Ad" class="glass-btn glass-btn-tint-green bg-emerald-100 text-green-800 w-7 h-7 rounded-lg flex items-center justify-center">
                        <i class="fa-solid fa-trash text-[10px]"></i>
                    </button>
                </div>
            `;
            listEl.appendChild(row);
        });

        Shared.renderPaginationControls(paginationEl, ads.length, adminAdsPage, (newPage) => {
            adminAdsPage = newPage;
            renderAdminAds();
        }, 'glass-btn-tint-green');
    }

    // Image Manager (Firebase + Local Cache)
    function updateImagePreview(url) {
        const previewBox = document.getElementById('new-image-preview-box');
        const previewImg = document.getElementById('new-image-preview');
        if (!previewBox || !previewImg) return;
        const clean = (url || '').trim();
        if (clean && (/^https?:\/\//i.test(clean) || clean.startsWith('data:image/'))) {
            previewImg.src = clean;
            previewBox.classList.remove('hidden');
        } else {
            previewImg.removeAttribute('src');
            previewBox.classList.add('hidden');
        }
    }

    function resetImageEditForm() {
        editingImageId = null;
        const titleInput = document.getElementById('new-image-title');
        const urlInput = document.getElementById('new-image-url');
        const codeInput = document.getElementById('new-image-code');
        const fileInput = document.getElementById('new-image-file');
        const catSelect = document.getElementById('new-image-category');
        const headingEl = document.getElementById('image-form-heading');
        const submitBtn = document.getElementById('btn-add-image');
        const cancelBtn = document.getElementById('btn-cancel-edit-image');

        if (titleInput) titleInput.value = '';
        if (urlInput) urlInput.value = '';
        if (codeInput) codeInput.value = '';
        if (fileInput) fileInput.value = '';
        if (catSelect) catSelect.value = 'banner';
        if (headingEl) headingEl.textContent = 'Add Image Task (Steps 2-4)';
        if (submitBtn) submitBtn.textContent = 'Save Image';
        if (cancelBtn) cancelBtn.classList.add('hidden');
        updateImagePreview('');
    }

    function startEditAdminImage(imgId) {
        const list = adminData.images || [];
        const img = list.find(item => item.id === imgId);
        if (!img) return;

        editingImageId = img.id;
        const titleInput = document.getElementById('new-image-title');
        const urlInput = document.getElementById('new-image-url');
        const codeInput = document.getElementById('new-image-code');
        const catSelect = document.getElementById('new-image-category');
        const headingEl = document.getElementById('image-form-heading');
        const submitBtn = document.getElementById('btn-add-image');
        const cancelBtn = document.getElementById('btn-cancel-edit-image');

        if (titleInput) titleInput.value = img.title;
        if (urlInput) urlInput.value = img.url;
        if (codeInput) codeInput.value = img.code || '';
        if (catSelect) catSelect.value = img.category || 'banner';
        if (headingEl) headingEl.textContent = 'Edit Image Task';
        if (submitBtn) submitBtn.textContent = 'Update Image';
        if (cancelBtn) cancelBtn.classList.remove('hidden');
        updateImagePreview(img.url);

        renderAdminImages();
    }

    function handleImageFileUpload(event) {
        const file = event.target && event.target.files && event.target.files[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            Shared.showToast('Please select a valid image file', 'error');
            return;
        }
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                const maxDim = 900;
                let w = img.width;
                let h = img.height;
                if (w > maxDim || h > maxDim) {
                    const ratio = Math.min(maxDim / w, maxDim / h);
                    w = Math.round(w * ratio);
                    h = Math.round(h * ratio);
                }
                const canvas = document.createElement('canvas');
                canvas.width = w;
                canvas.height = h;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, w, h);
                const dataUrl = canvas.toDataURL('image/webp', 0.82);

                const urlInput = document.getElementById('new-image-url');
                const titleInput = document.getElementById('new-image-title');
                if (urlInput) urlInput.value = dataUrl;
                if (titleInput && !titleInput.value.trim()) {
                    titleInput.value = file.name.replace(/\.[^.]+$/, '');
                }
                updateImagePreview(dataUrl);
                Shared.showToast('Image loaded & optimized!', 'success');
            };
            img.src = reader.result;
        };
        reader.readAsDataURL(file);
    }

    function addOrUpdateAdminImage() {
        const titleInput = document.getElementById('new-image-title');
        const urlInput = document.getElementById('new-image-url');
        const codeInput = document.getElementById('new-image-code');
        const catSelect = document.getElementById('new-image-category');

        const title = (titleInput ? titleInput.value.trim() : '') || 'Image Task';
        const url = urlInput ? urlInput.value.trim() : '';
        const code = codeInput ? codeInput.value.trim() : '';
        const category = catSelect ? catSelect.value : 'banner';

        if (!url || !code) {
            Shared.showToast('Enter Image URL/Upload and Verify Code', 'error');
            return;
        }
        if (!Shared.isHttpUrl(url) && !url.startsWith('data:image/')) {
            Shared.showToast('Provide a valid http(s) URL or upload an image', 'error');
            return;
        }

        const wasEdit = Boolean(editingImageId);
        let targetImg = null;
        adminData.images = adminData.images || [];

        if (wasEdit) {
            const idx = adminData.images.findIndex(item => item.id === editingImageId);
            if (idx === -1) {
                resetImageEditForm();
                Shared.showToast('Image no longer exists', 'error');
                return;
            }
            targetImg = {
                ...adminData.images[idx],
                title,
                url,
                code,
                category,
                updatedAt: Date.now()
            };
            adminData.images[idx] = targetImg;
        } else {
            targetImg = {
                id: `img_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                title,
                url,
                code,
                category,
                createdAt: Date.now(),
                updatedAt: Date.now()
            };
            adminData.images.unshift(targetImg);
            adminImagesPage = 1;
        }

        resetImageEditForm();
        renderAdminImages();
        persistAdminSync(
            () => Shared.saveImageToFirebase(targetImg),
            wasEdit ? 'Image updated in Firebase!' : 'Image saved to Firebase!',
            'Saved locally (Firebase write error)'
        );
    }

    function deleteAdminImage(imgId) {
        adminData.images = (adminData.images || []).filter(item => item.id !== imgId);
        if (editingImageId === imgId) resetImageEditForm();
        renderAdminImages();
        persistAdminSync(
            () => Shared.deleteImageFromFirebase(imgId),
            'Image deleted from Firebase',
            'Deleted locally (Firebase delete error)'
        );
    }

    function copyImageUrl(imgId) {
        const img = (adminData.images || []).find(item => item.id === imgId);
        if (!img || !img.url) return;
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            navigator.clipboard.writeText(img.url).then(() => {
                Shared.showToast('Image URL copied!', 'success');
            }).catch(() => {
                Shared.showToast('Copy failed', 'error');
            });
        }
    }

    function renderAdminImages() {
        const listEl = document.getElementById('admin-images-list');
        const countEl = document.getElementById('admin-images-count');
        const paginationEl = document.getElementById('admin-images-pagination');
        if (!listEl) return;

        const images = adminData.images || [];
        if (countEl) countEl.textContent = String(images.length);

        listEl.innerHTML = '';
        if (!images.length) {
            listEl.innerHTML = `<div class="glass-subcard rounded-xl p-3 text-center text-[11px] font-semibold text-slate-500">No images saved yet.</div>`;
            if (paginationEl) paginationEl.innerHTML = '';
            return;
        }

        const totalPages = Math.max(1, Math.ceil(images.length / Shared.ITEMS_PER_PAGE));
        if (adminImagesPage > totalPages) adminImagesPage = totalPages;
        const start = (adminImagesPage - 1) * Shared.ITEMS_PER_PAGE;
        const pageItems = images.slice(start, start + Shared.ITEMS_PER_PAGE);

        pageItems.forEach(item => {
            const row = document.createElement('div');
            const isEditing = editingImageId === item.id;
            row.className = `glass-subcard rounded-xl p-2 flex items-center justify-between gap-2.5 ${isEditing ? 'admin-edit-highlight' : ''}`;
            const safeId = Shared.escapeHtml(item.id);
            const safeUrl = Shared.escapeHtml(item.url);
            row.innerHTML = `
                <img src="${safeUrl}" alt="${Shared.escapeHtml(item.title)}" class="w-12 h-12 rounded-lg object-cover border border-orange-200 bg-white shrink-0" />
                <div class="min-w-0 flex-1 leading-tight">
                    <div class="flex items-center gap-1.5">
                        <span class="text-xs font-extrabold text-orange-600 truncate">${Shared.escapeHtml(item.code || item.title)}</span>
                        <span class="glass-pill-orange px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase">${Shared.escapeHtml(item.category || 'banner')}</span>
                    </div>
                    <div class="text-[10px] font-medium text-slate-600 truncate mt-0.5">${safeUrl.startsWith('data:') ? 'Uploaded Image (Base64)' : safeUrl}</div>
                </div>
                <div class="flex items-center gap-1 shrink-0">
                    <button type="button" data-copy-image="${safeId}" title="Copy URL" class="glass-btn glass-btn-tint-green bg-emerald-100 text-green-800 w-7 h-7 rounded-lg flex items-center justify-center">
                        <i class="fa-solid fa-copy text-[10px]"></i>
                    </button>
                    <button type="button" data-edit-image="${safeId}" title="Edit Image" class="glass-btn glass-btn-green bg-green-600 text-white w-7 h-7 rounded-lg flex items-center justify-center">
                        <i class="fa-solid fa-pen-to-square text-[10px]"></i>
                    </button>
                    <button type="button" data-delete-image="${safeId}" title="Delete Image" class="glass-btn glass-btn-tint-green bg-emerald-100 text-green-800 w-7 h-7 rounded-lg flex items-center justify-center">
                        <i class="fa-solid fa-trash text-[10px]"></i>
                    </button>
                </div>
            `;
            listEl.appendChild(row);
        });

        Shared.renderPaginationControls(paginationEl, images.length, adminImagesPage, (newPage) => {
            adminImagesPage = newPage;
            renderAdminImages();
        }, 'glass-btn-tint-green');
    }

    function bindEvents() {
        const genTaskCodeBtn = document.getElementById('btn-gen-task-code');
        const addTaskBtn = document.getElementById('btn-add-task');
        const cancelEditTaskBtn = document.getElementById('btn-cancel-edit-task');
        const tasksListEl = document.getElementById('admin-tasks-list');

        const genAudioCodeBtn = document.getElementById('btn-gen-audio-code');
        const addAudioBtn = document.getElementById('btn-add-audio-task');
        const cancelEditAudioBtn = document.getElementById('btn-cancel-edit-audio');
        const audioListEl = document.getElementById('admin-audio-list');

        const genVideoCodeBtn = document.getElementById('btn-gen-video-code');
        const addVideoBtn = document.getElementById('btn-add-video-task');
        const cancelEditVideoBtn = document.getElementById('btn-cancel-edit-video');
        const videoListEl = document.getElementById('admin-video-list');

        const saveBannerBtn = document.getElementById('btn-save-star-banner');
        const resetBannerBtn = document.getElementById('btn-reset-star-banner');

        const genLinkCodeBtn = document.getElementById('btn-gen-link-code');
        const addLinkBtn = document.getElementById('btn-add-link');
        const cancelEditLinkBtn = document.getElementById('btn-cancel-edit-link');
        const linksListEl = document.getElementById('admin-links-list');

        const genAdCodeBtn = document.getElementById('btn-gen-ad-code');
        const addAdBtn = document.getElementById('btn-add-ad');
        const cancelEditAdBtn = document.getElementById('btn-cancel-edit-ad');
        const importAdsBtn = document.getElementById('btn-import-default-ads');
        const adsListEl = document.getElementById('admin-ads-list');

        const genImageCodeBtn = document.getElementById('btn-gen-image-code');
        const imageUrlInput = document.getElementById('new-image-url');
        const imageFileInput = document.getElementById('new-image-file');
        const addImageBtn = document.getElementById('btn-add-image');
        const cancelEditImageBtn = document.getElementById('btn-cancel-edit-image');
        const imagesListEl = document.getElementById('admin-images-list');

        if (genTaskCodeBtn) genTaskCodeBtn.addEventListener('click', () => generateManagedTaskCode('tasks'));
        if (addTaskBtn) addTaskBtn.addEventListener('click', () => addOrUpdateManagedTask('tasks'));
        if (cancelEditTaskBtn) {
            cancelEditTaskBtn.addEventListener('click', () => {
                resetTaskEditForm();
                renderAdminTasks();
            });
        }

        if (genAudioCodeBtn) genAudioCodeBtn.addEventListener('click', () => generateManagedTaskCode('audio'));
        if (addAudioBtn) addAudioBtn.addEventListener('click', () => addOrUpdateManagedTask('audio'));
        if (cancelEditAudioBtn) {
            cancelEditAudioBtn.addEventListener('click', () => {
                resetAudioEditForm();
                renderAdminAudioTasks();
            });
        }

        if (genVideoCodeBtn) genVideoCodeBtn.addEventListener('click', () => generateManagedTaskCode('video'));
        if (addVideoBtn) addVideoBtn.addEventListener('click', () => addOrUpdateManagedTask('video'));
        if (cancelEditVideoBtn) {
            cancelEditVideoBtn.addEventListener('click', () => {
                resetVideoEditForm();
                renderAdminVideoTasks();
            });
        }
        if (videoListEl) {
            videoListEl.addEventListener('click', (event) => {
                const editBtn = event.target.closest('[data-edit-video]');
                if (editBtn) {
                    const videoId = editBtn.getAttribute('data-edit-video');
                    if (videoId) startEditManagedTask('video', videoId);
                    return;
                }
                const delBtn = event.target.closest('[data-delete-video]');
                if (delBtn) {
                    const videoId = delBtn.getAttribute('data-delete-video');
                    if (videoId) deleteManagedTask('video', videoId);
                }
            });
        }

        if (saveBannerBtn) saveBannerBtn.addEventListener('click', saveStarBannerSettings);
        if (resetBannerBtn) resetBannerBtn.addEventListener('click', resetStarBannerSettings);

        if (tasksListEl) {
            tasksListEl.addEventListener('click', (event) => {
                const editBtn = event.target.closest('[data-edit-task]');
                if (editBtn) {
                    const taskId = editBtn.getAttribute('data-edit-task');
                    if (taskId) startEditManagedTask('tasks', taskId);
                    return;
                }
                const delBtn = event.target.closest('[data-delete-task]');
                if (delBtn) {
                    const taskId = delBtn.getAttribute('data-delete-task');
                    if (taskId) deleteManagedTask('tasks', taskId);
                }
            });
        }

        if (audioListEl) {
            audioListEl.addEventListener('click', (event) => {
                const editBtn = event.target.closest('[data-edit-audio]');
                if (editBtn) {
                    const audioId = editBtn.getAttribute('data-edit-audio');
                    if (audioId) startEditManagedTask('audio', audioId);
                    return;
                }
                const delBtn = event.target.closest('[data-delete-audio]');
                if (delBtn) {
                    const audioId = delBtn.getAttribute('data-delete-audio');
                    if (audioId) deleteManagedTask('audio', audioId);
                }
            });
        }

        if (genLinkCodeBtn) genLinkCodeBtn.addEventListener('click', generateRandomLinkCode);
        if (addLinkBtn) addLinkBtn.addEventListener('click', addOrUpdateAdminLink);
        if (cancelEditLinkBtn) {
            cancelEditLinkBtn.addEventListener('click', () => {
                resetLinkEditForm();
                renderAdminLinks();
            });
        }

        if (linksListEl) {
            linksListEl.addEventListener('click', (event) => {
                const editBtn = event.target.closest('[data-edit-link]');
                if (editBtn) {
                    const linkId = editBtn.getAttribute('data-edit-link');
                    if (linkId) startEditAdminLink(linkId);
                    return;
                }
                const delBtn = event.target.closest('[data-delete-link]');
                if (delBtn) {
                    const linkId = delBtn.getAttribute('data-delete-link');
                    if (linkId) deleteAdminLink(linkId);
                }
            });
        }

        if (genAdCodeBtn) {
            genAdCodeBtn.addEventListener('click', () => {
                const input = document.getElementById('new-ad-code');
                if (input) input.value = 'ad-' + Math.floor(100 + Math.random() * 900);
            });
        }
        if (addAdBtn) addAdBtn.addEventListener('click', addOrUpdateAdminAd);
        if (cancelEditAdBtn) {
            cancelEditAdBtn.addEventListener('click', () => {
                resetAdEditForm();
                renderAdminAds();
            });
        }
        if (importAdsBtn) importAdsBtn.addEventListener('click', importDefaultAds);
        if (adsListEl) {
            adsListEl.addEventListener('click', (event) => {
                const toggleBtn = event.target.closest('[data-toggle-ad]');
                if (toggleBtn) {
                    const adId = toggleBtn.getAttribute('data-toggle-ad');
                    if (adId) toggleAdminAdActive(adId);
                    return;
                }
                const editBtn = event.target.closest('[data-edit-ad]');
                if (editBtn) {
                    const adId = editBtn.getAttribute('data-edit-ad');
                    if (adId) startEditAdminAd(adId);
                    return;
                }
                const delBtn = event.target.closest('[data-delete-ad]');
                if (delBtn) {
                    const adId = delBtn.getAttribute('data-delete-ad');
                    if (adId) deleteAdminAd(adId);
                }
            });
        }

        if (genImageCodeBtn) {
            genImageCodeBtn.addEventListener('click', () => {
                const input = document.getElementById('new-image-code');
                if (input) input.value = 'img-' + Math.floor(100 + Math.random() * 900);
            });
        }
        if (imageUrlInput) {
            imageUrlInput.addEventListener('input', (e) => updateImagePreview(e.target.value));
        }
        if (imageFileInput) {
            imageFileInput.addEventListener('change', handleImageFileUpload);
        }
        if (addImageBtn) addImageBtn.addEventListener('click', addOrUpdateAdminImage);
        if (cancelEditImageBtn) {
            cancelEditImageBtn.addEventListener('click', () => {
                resetImageEditForm();
                renderAdminImages();
            });
        }
        if (imagesListEl) {
            imagesListEl.addEventListener('click', (event) => {
                const copyBtn = event.target.closest('[data-copy-image]');
                if (copyBtn) {
                    const imgId = copyBtn.getAttribute('data-copy-image');
                    if (imgId) copyImageUrl(imgId);
                    return;
                }
                const editBtn = event.target.closest('[data-edit-image]');
                if (editBtn) {
                    const imgId = editBtn.getAttribute('data-edit-image');
                    if (imgId) startEditAdminImage(imgId);
                    return;
                }
                const delBtn = event.target.closest('[data-delete-image]');
                if (delBtn) {
                    const imgId = delBtn.getAttribute('data-delete-image');
                    if (imgId) deleteAdminImage(imgId);
                }
            });
        }
    }

    global.addEventListener('storage', (event) => {
        if (event.key === Shared.STORAGE_KEY) {
            adminData = Shared.loadAdminDataLocal();
            renderCurrentPage();
        }
        if (event.key === Shared.USER_PROGRESS_KEY) {
            userProgress = Shared.loadUserProgress();
            Shared.updateHeaderBalances(userProgress);
        }
    });

    function updateFirebaseSyncUI(source, err) {
        const noticeEl = document.getElementById('admin-firebase-notice');
        const noticeTitleEl = document.getElementById('admin-firebase-notice-title');
        const noticeDescEl = document.getElementById('admin-firebase-notice-desc');
        const badgeText = source === 'firebase'
            ? 'Firebase Live'
            : (source === 'error' ? 'Firebase Blocked' : 'Local Cache');

        ['firebase-status-dashboard', 'firebase-status-tasks', 'firebase-status-audio', 'firebase-status-video', 'firebase-status-links', 'firebase-status-ads', 'firebase-status-images'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.textContent = badgeText;
        });

        if (!noticeEl) return;
        const msg = err && (err.code || err.message) ? `${err.code || ''} ${err.message || ''}` : '';
        if (source === 'error' || /permission/i.test(msg)) {
            noticeEl.classList.remove('hidden');
            if (noticeTitleEl) noticeTitleEl.textContent = 'Firebase RTDB Permission Denied';
            if (noticeDescEl) {
                noticeDescEl.textContent = 'admin-ty RTDB rules currently block global read/write. Publish Firebase RTDB rules allowing linkopener so Admin updates sync globally to all users.';
            }
        } else if (source === 'firebase') {
            noticeEl.classList.add('hidden');
        }
    }

    function renderAdminDashboard() {
        const setTxt = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = String(val);
        };

        const today = analyticsSummary.today || {};
        const d7 = analyticsSummary.last7Days || {};
        const d30 = analyticsSummary.monthly || {};
        const tot = analyticsSummary.total || {};

        const linkOpenSum = (adminData.links || []).reduce((sum, item) => sum + (item.openCount || 0), 0);
        const totalLinksOpened = Math.max(tot.linkOpens || 0, linkOpenSum);

        setTxt('dash-links-today', today.linkOpens || 0);
        setTxt('dash-links-7d', d7.linkOpens || 0);
        setTxt('dash-links-30d', d30.linkOpens || 0);
        setTxt('dash-links-total', totalLinksOpened);

        setTxt('dash-ads-today', today.adsWatched || 0);
        setTxt('dash-ads-7d', d7.adsWatched || 0);
        setTxt('dash-ads-30d', d30.adsWatched || 0);
        setTxt('dash-ads-total', tot.adsWatched || 0);

        setTxt('dash-audio-today', today.audioCompleted || 0);
        setTxt('dash-audio-7d', d7.audioCompleted || 0);
        setTxt('dash-audio-30d', d30.audioCompleted || 0);
        setTxt('dash-audio-total', `${tot.audioCompleted || 0} total`);

        setTxt('dash-video-today', today.videoCompleted || 0);
        setTxt('dash-video-7d', d7.videoCompleted || 0);
        setTxt('dash-video-30d', d30.videoCompleted || 0);
        setTxt('dash-video-total', `${tot.videoCompleted || 0} total`);

        setTxt('dash-image-today', today.imageCompleted || 0);
        setTxt('dash-image-7d', d7.imageCompleted || 0);
        setTxt('dash-image-30d', d30.imageCompleted || 0);
        setTxt('dash-image-total', `${tot.imageCompleted || 0} total`);

        setTxt('dash-star-today', today.starCompleted || 0);
        setTxt('dash-star-7d', d7.starCompleted || 0);
        setTxt('dash-star-30d', d30.starCompleted || 0);
        setTxt('dash-star-total', `${tot.starCompleted || 0} total`);

        const breakdownEl = document.getElementById('dash-7d-breakdown');
        if (!breakdownEl) return;
        const series = analyticsSummary.dailySeries || [];
        const maxOpens = Math.max(1, ...series.map(s => s.linkOpens || 0));

        breakdownEl.innerHTML = '';
        series.slice().reverse().forEach(day => {
            const pct = Math.round(((day.linkOpens || 0) / maxOpens) * 100);
            const row = document.createElement('div');
            row.className = 'glass-subcard rounded-xl p-2 space-y-1';
            row.innerHTML = `
                <div class="flex items-center justify-between text-[11px] font-extrabold">
                    <span class="text-slate-800">${Shared.escapeHtml(day.label)} <span class="text-[9px] font-semibold text-slate-400">(${Shared.escapeHtml(day.date)})</span></span>
                    <span class="text-orange-600">${day.linkOpens || 0} opens</span>
                </div>
                <div class="w-full h-1.5 rounded-full bg-orange-100 overflow-hidden">
                    <div class="h-full rounded-full bg-gradient-to-r from-orange-500 to-green-600" style="width: ${pct}%"></div>
                </div>
                <div class="flex flex-wrap items-center gap-2 text-[9px] font-bold text-slate-600">
                    <span>Ads: <strong class="text-slate-900">${day.adsWatched || 0}</strong></span>
                    <span>• Audio: <strong class="text-slate-900">${day.audioCompleted || 0}</strong></span>
                    <span>• Video: <strong class="text-slate-900">${day.videoCompleted || 0}</strong></span>
                    <span>• Image: <strong class="text-slate-900">${day.imageCompleted || 0}</strong></span>
                    <span>• Star: <strong class="text-slate-900">${day.starCompleted || 0}</strong></span>
                </div>
            `;
            breakdownEl.appendChild(row);
        });
    }

    global.addEventListener('DOMContentLoaded', () => {
        bindEvents();
        Shared.updateHeaderBalances(userProgress);
        renderCurrentPage();

        if (getCurrentPage() === 'dashboard' && typeof Shared.subscribeAnalyticsData === 'function') {
            Shared.subscribeAnalyticsData((summary, source) => {
                analyticsSummary = summary;
                updateFirebaseSyncUI(source, null);
                renderAdminDashboard();
            }, (err) => {
                updateFirebaseSyncUI('error', err);
            });
        }

        Shared.subscribeAdminData((nextData, source) => {
            const bannerChanged = JSON.stringify(adminData.starBanner) !== JSON.stringify(nextData.starBanner);
            const tasksChanged = JSON.stringify(adminData.tasks) !== JSON.stringify(nextData.tasks);
            const audioChanged = JSON.stringify(adminData.audioTasks) !== JSON.stringify(nextData.audioTasks);
            const videoChanged = JSON.stringify(adminData.videoTasks) !== JSON.stringify(nextData.videoTasks);
            const linksChanged = JSON.stringify(adminData.links) !== JSON.stringify(nextData.links);
            const adsChanged = JSON.stringify(adminData.ads) !== JSON.stringify(nextData.ads);
            const imagesChanged = JSON.stringify(adminData.images) !== JSON.stringify(nextData.images);

            adminData = nextData;
            updateFirebaseSyncUI(source, null);

            const page = getCurrentPage();
            if (page === 'dashboard') {
                renderAdminDashboard();
            } else if (page === 'tasks') {
                const activeEl = document.activeElement;
                const editingBanner = activeEl && typeof activeEl.id === 'string' && activeEl.id.startsWith('banner-');
                if (bannerChanged && !editingBanner) renderStarBannerForm();
                if (tasksChanged) renderAdminTasks();
            } else if (page === 'audio' && audioChanged) {
                renderAdminAudioTasks();
            } else if (page === 'video' && videoChanged) {
                renderAdminVideoTasks();
            } else if (page === 'links' && linksChanged) {
                renderAdminLinks();
            } else if (page === 'ads' && adsChanged) {
                renderAdminAds();
            } else if (page === 'images' && imagesChanged) {
                renderAdminImages();
            }
        }, (err) => {
            updateFirebaseSyncUI('error', err);
        });
    });
})(window);
