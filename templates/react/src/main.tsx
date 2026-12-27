import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { installExperimentMenu } from '../../../shared/experiment-menu';

installExperimentMenu();

const App = function() {
	const [count, setCount] = useState(0);

	return (
		<main>
			<h1>Web app prototype</h1>
			<p>Replace this interaction with the main action in your idea.</p>
			<button type="button" onClick={() => setCount(count + 1)}>
				Count: {count}
			</button>
		</main>
	);
};

const container = document.getElementById('app');
if (!container) throw new Error('App mount is missing.');

createRoot(container).render(<App />);
