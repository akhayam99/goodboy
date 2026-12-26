import { Scene } from './Scene';
import { stepStyle } from './stepStyle';

export const BrowserScene = () => (
  <Scene
    className="browserScene"
    label="A checkout page open inside Goodboy, where a Scout types the customer name"
  >
    <p className="browserBar">
      <span>localhost:5173/checkout</span>
    </p>
    <p className="browserWho">A Scout tries this page</p>
    <div className="browserForm">
      <p>Customer</p>
      <p className="browserField" data-on="">
        <span className="browserTyped">Northwind</span>
      </p>
      <p>Seats</p>
      <p className="browserField">12</p>
      <p className="browserTotal" data-step="" style={stepStyle({ n: 7 })}>
        <span>Total</span> <b>340.00 €</b>
      </p>
    </div>
  </Scene>
);
