import { HomePage } from './HomePage';
import { mountRoot } from '../../lib/mountRoot';
import '../../styles/base.css';
import '../../styles/consent.css';

const params = new URLSearchParams(window.location.search);
const mock = params.get('fidelity');

if (mock === null) {
  mountRoot({ children: <HomePage /> });
}

if (mock !== null) {
  document.getElementById('root')?.replaceChildren();
  void import('../../components/FidelityView').then(({ FidelityView }) => {
    mountRoot({ children: <FidelityView mock={mock} /> });
  });
}
