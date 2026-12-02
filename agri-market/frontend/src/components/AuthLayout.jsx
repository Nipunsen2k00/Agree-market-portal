import Logo from './Logo';

/** Two-column layout for login / register: brand panel on the left, form on the right. */
export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="auth-wrap">
      <aside className="auth-side">
        <Logo />
        <div>
          <h2>{title}</h2>
          <p>{subtitle}</p>
        </div>
        <ul>
          <li><span>🌱</span><div><strong>Sell directly</strong><br /><small>List your harvest in minutes and reach buyers island-wide.</small></div></li>
          <li><span>⚖️</span><div><strong>Fair, transparent prices</strong><br /><small>Every price is checked against wholesale market rates.</small></div></li>
          <li><span>🔔</span><div><strong>Real-time updates</strong><br /><small>Get notified the moment an order changes.</small></div></li>
        </ul>
      </aside>
      {children}
    </div>
  );
}
