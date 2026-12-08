export default function ErrorBox({ message }) {
  return message ? <div className="error" role="alert">{message}</div> : null;
}
