export default function PastToggle({ hasPast, showPast, setShowPast }) {
  if (!hasPast) return null;
  return (
    <button className="ghost small" onClick={() => setShowPast(!showPast)}>
      {showPast ? "Hide past Fridays" : "Show past Fridays"}
    </button>
  );
}
