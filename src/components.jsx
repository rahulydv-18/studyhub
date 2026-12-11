import { useApp } from "./store";
import { viewerFor } from "./utils";

const P = {
  home: <path d="M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></>,
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  bookmark: <path d="M6 3h12v18l-6-4-6 4z" />,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>,
  trash: <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />,
  edit: <path d="M4 20h4L19 9l-4-4L4 16z" />,
  close: <path d="M5 5l14 14M19 5L5 19" />,
  plus: <path d="M12 5v14M5 12h14" />,
  flag: <path d="M5 21V4h12l-2 4 2 4H5" />,
  trophy: <path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4v2a3 3 0 0 0 3 3M17 6h3v2a3 3 0 0 1-3 3M12 14v4M8 21h8" />,
};
export const Icon = ({ name, filled, size = 22 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name]}</svg>
);

export function BookmarkBtn({ id, payload, label = "Save" }) {
  const { bookmarks, toggleBookmark } = useApp();
  const on = !!bookmarks[id];
  return (
    <button className={on ? "iconbtn on" : "iconbtn"} aria-label={on ? "Remove from saved" : label} onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleBookmark(id, payload); }}>
      <Icon name="bookmark" filled={on} size={20} />
    </button>
  );
}

// Opens videos and Google Drive PDFs inside the app. Other links open in a new tab.
export function Viewer({ item, onClose }) {
  const v = viewerFor(item.url);
  return (
    <div className="modal" onClick={onClose}>
      <div className="sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheethead">
          <b>{item.title}</b>
          <button className="iconbtn" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
        {v.kind !== "link" && (
          <div className={v.kind === "youtube" ? "frame video" : "frame doc"}>
            <iframe src={v.src} title={item.title} allow="fullscreen; autoplay; encrypted-media" allowFullScreen />
          </div>
        )}
        <a className="btn ghost" href={item.url} target="_blank" rel="noreferrer">Open in new tab</a>
      </div>
    </div>
  );
}

export const Empty = ({ children }) => <p className="note">{children}</p>;
export const Loading = () => <p className="note">Loading...</p>;
