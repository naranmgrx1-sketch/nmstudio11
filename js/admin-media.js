(function () {
  'use strict';

  const table = document.getElementById('adminMediaTable');
  const notice = document.getElementById('appNotice');
  const csrf = document.querySelector('meta[name="csrf-token"]');
  const modal = document.getElementById('deleteSongModal');
  const songName = document.getElementById('deleteSongName');
  const songArtist = document.getElementById('deleteSongArtist');
  const cancelButton = document.getElementById('cancelDeleteSong');
  const confirmButton = document.getElementById('confirmDeleteSong');
  if (!table || !csrf) return;
  let pendingDelete = null;

  function notify(message, isError) {
    if (!notice) return;
    notice.textContent = message;
    notice.classList.toggle('is-error', Boolean(isError));
  }

  function closeModal() {
    modal.classList.add('hidden');
    pendingDelete = null;
    confirmButton.disabled = false;
  }

  function openModal(button) {
    pendingDelete = {
      id: button.dataset.deleteMedia,
      title: button.dataset.mediaTitle || 'Untitled song',
      artist: button.dataset.mediaArtist || 'Unknown artist'
    };
    songName.textContent = pendingDelete.title;
    songArtist.textContent = pendingDelete.artist;
    modal.classList.remove('hidden');
    cancelButton.focus();
  }

  table.addEventListener('click', function (event) {
    const button = event.target.closest('[data-delete-media]');
    if (!button) return;
    openModal(button);
  });

  cancelButton.addEventListener('click', closeModal);
  modal.addEventListener('click', function (event) {
    if (event.target === modal) closeModal();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key === 'Escape' && !modal.classList.contains('hidden')) closeModal();
  });

  confirmButton.addEventListener('click', async function () {
    if (!pendingDelete) return;
    const id = pendingDelete.id;
    const title = pendingDelete.title;
    confirmButton.disabled = true;
    try {
      const response = await window.fetch('api.php?action=tracks', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrf.content
        },
        body: JSON.stringify({ id: id, deleted: true })
      });
      const result = await response.json();
      if (!response.ok || !result || result.success !== true) {
        throw new Error(result && result.error ? result.error : 'The song could not be deleted.');
      }
      const row = table.querySelector('[data-media-track="' + CSS.escape(id) + '"]');
      if (row) row.remove();
      if (!table.querySelector('[data-media-track]')) {
        table.querySelector('tbody').innerHTML = '<tr data-empty-media><td colspan="5">No catalog media has been uploaded.</td></tr>';
      }
      const count = document.getElementById('dashboardSongCount');
      if (count) count.textContent = String(Math.max(0, Number(count.textContent) - 1));
      notify('Song and associated media deleted successfully.', false);
      closeModal();
    } catch (error) {
      notify(error.message || 'The song could not be deleted.', true);
      confirmButton.disabled = false;
    }
  });
}());
