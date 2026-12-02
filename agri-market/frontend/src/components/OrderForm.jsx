import { useState } from 'react';
import api, { errorMessage } from '../api/client';
import Alert from './Alert';
import { rs } from '../utils/format';

/** Place an order for a listing: POST /api/orders */
export default function OrderForm({ listing, onDone, onCancel }) {
  const [quantity, setQuantity] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const qty = Number(quantity);
  const submit = async (e) => {
    e.preventDefault();
    if (!(qty > 0)) return setError('Enter a quantity greater than 0');
    if (qty > listing.quantity) return setError(`Only ${listing.quantity} ${listing.unit} available`);
    if (deliveryAddress.trim().length < 5) return setError('Enter a delivery address');
    setSaving(true);
    try {
      await api.post('/orders', { listingId: listing.id, quantity: qty, deliveryAddress });
      onDone(`Order placed for ${qty} ${listing.unit} of ${listing.crop.name}.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="form order-form" onSubmit={submit}>
      <Alert onClose={() => setError('')}>{error}</Alert>
      <label>Quantity ({listing.unit})
        <input type="number" min="0.01" step="0.01" max={listing.quantity} value={quantity} onChange={(e) => setQuantity(e.target.value)} />
      </label>
      <label>Delivery address
        <input value={deliveryAddress} onChange={(e) => setDeliveryAddress(e.target.value)} />
      </label>
      {qty > 0 && <p>Total: <b>{rs(qty * listing.pricePerUnit)}</b></p>}
      <div className="row">
        <button className="btn" disabled={saving}>{saving ? 'Placing…' : 'Confirm order'}</button>
        {onCancel && <button type="button" className="btn btn-light" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
