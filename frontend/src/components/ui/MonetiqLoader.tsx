import "./MonetiqLoader.module.css";
export default function MonetiqLoader() {
  return (
    <div className="monetiq-loader">
      <div className="flow-ring"></div>

      <div className="flow-orbit">
        <span></span>
        <span></span>
        <span></span>
      </div>

      <p>Monetiq Flow</p>
    </div>
  );
}
