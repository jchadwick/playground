import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { installNativeMenu } from '../../../shared/native-menu';

installNativeMenu();

const App = function() {
	const [count, setCount] = useState(0);

	return (
		<main className="mobile-screen space-y-4">
			<h1 className="mobile-title">Web app prototype</h1>
			<p className="text-subtle">Replace this interaction with the main action in your idea.</p>
			<button className="mobile-action w-full" type="button" onClick={() => setCount(count + 1)}>
				Count: {count}
			</button>
		</main>
	);
};

const container = document.getElementById('app');
if (!container) throw new Error('App mount is missing.');

createRoot(container).render(<App />);
