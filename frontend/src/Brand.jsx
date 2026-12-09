export default function Brand({ small }) {
  return (
    <div className={`brand ${small ? "small" : ""}`}>
      <span className="logo-badge"><img src="/logo.png" alt="" /></span>
      <span className="brand-name">Edison Followup</span>
    </div>
  );
}
