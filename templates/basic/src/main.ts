import { installExperimentMenu } from '../../../shared/experiment-menu';

installExperimentMenu();

const heading = document.querySelector('h1');

if (!heading) throw new Error('Starter heading is missing.');

// Build your experiment here.
