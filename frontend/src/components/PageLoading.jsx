import ErrorBox from "./ErrorBox.jsx";

// Page title with a loading skeleton (or the error, if loading failed).
export default function PageLoading({ title, error }) {
  return (
    <section>
      <div className="page-head"><h1>{title}</h1></div>
      <ErrorBox message={error} />
      {!error && <div className="skeleton-list">{[0, 1, 2].map((i) => <div key={i} className="skeleton" />)}</div>}
    </section>
  );
}
