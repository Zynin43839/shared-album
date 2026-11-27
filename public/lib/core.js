/**
 * The one copy of the album's state, plus the four helpers every other module
 * reaches for.
 *
 * The album, the upload queue and the thank-you card all read `state` and all
 * report through `toast`. Importing the same object here — rather than each
 * module keeping its own — is what lets a screen move out of app.js without a
 * second, silent copy of `items` or `cursor` appearing behind it, which is the
 * failure mode that makes a split app show a photo it cannot open.
 */

export const $ = (s) => document.querySelector(s);

export const state = {
  code: '',
  guest: '',
  cfg: { title: 'อัลบั้มงานอีเวนต์', maxPhotoMb: 12, maxVideoMb: 80, date: '', expiresAt: '' },
  items: [],
  byId: new Map(),
  cursor: null,
  page: 1,
  revealed: 0,
  onlyMine: false,
  query: '',          // album search: guest name typed by the guest
  loading: false,
  stage: [],
  batchIds: new Set(),
  frame: '',      // '' = อัตโนมัติ, otherwise 'v0'..'v6'
  lbFrame: '',    // frame chosen for a single-photo download ('' = none)
  lbItem: null,
  lbPreview: null,
  lbFrameCache: new Map(),   // `${itemId}|${frame}` -> rendered Blob, so a re-pick is instant
  queue: [],
  active: 0,
  expired: false,
  uploadClosed: false,   // UPLOAD_UNTIL has passed: viewing works, sending does not
  knownNames: [],        // guest names from one lightweight list call, for the duplicate check
  myNames: new Set(),    // names this device has already uploaded under
  namesLoading: null,
  namesLoaded: false,
  bundleOff: false,   // set after 2 bundle failures: fall back to one request per photo
  bundleFails: 0,
};

let toastTimer;

/** One line at the bottom of the screen. The guest needs the news, not a dialog. */
export function toast(msg, ms = 3200) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), ms);
}

/** Hand a finished blob to the phone: share sheet on iOS, a download elsewhere. */
export function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  // On iOS the only path that reliably reaches Photos is the native share sheet.
  // `download` is ignored there, and a blob URL in a new tab is often blocked.
  if (ios && navigator.canShare) {
    try {
      const file = new File([blob], filename, { type: blob.type || 'image/png' });
      if (navigator.canShare({ files: [file] })) {
        navigator
          .share({ files: [file] })
          .then(() => toast('เลือก “บันทึกไปยังรูปภาพ” ในเมนูที่เปิดขึ้น', 8000))
          .catch(() => {
            window.open(url, '_blank');
            toast('กดค้างที่ภาพ แล้วเลือก “บันทึกไปยังรูปภาพ”', 8000);
          });
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
        return;
      }
    } catch {
      /* fall through to the anchor path */
    }
  }

  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  try {
    a.click();
  } catch {
    /* some in-app browsers refuse the click */
  }
  a.remove();

  if (ios) {
    const w = window.open(url, '_blank');
    toast(
      w ? 'กดค้างที่ภาพ แล้วเลือก “บันทึกไปยังรูปภาพ”'
        : 'เบราว์เซอร์นี้บล็อกการดาวน์โหลด ให้กดค้างที่ภาพแล้วเลือกบันทึก',
      8000
    );
  }

  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** The event code carried on every API call, or '' when the album has no code. */
export function q() {
  return state.code ? `?e=${encodeURIComponent(state.code)}` : '';
}

export function setExpired() {
  state.expired = true;
  $('#eventSub').textContent = 'อัลบั้มนี้ปิดรับชมแล้ว';
  toast('อัลบั้มปิดรับชมแล้ว ขอบคุณที่ร่วมเป็นส่วนหนึ่งในวันสำคัญของเรา', 5000);
  lockActions();
}

/**
 * Freeze the shooting controls when uploading cannot work (expired album, wrong
 * link). Leaving them tappable is worse than hiding them: the guest picks a
 * photo, waits, and only then learns it will never be accepted.
 */
export function lockActions() {
  const actions = document.querySelector('.actions');
  if (actions) actions.classList.add('isLocked');
  document.querySelectorAll('.btn input').forEach((i) => (i.disabled = true));
  const rec = document.getElementById('recBtn');
  if (rec) rec.disabled = true;
}
