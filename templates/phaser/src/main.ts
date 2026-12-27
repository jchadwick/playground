import Phaser from 'phaser';
import { installExperimentMenu } from '../../../shared/experiment-menu';

installExperimentMenu();

const game = new Phaser.Game({
	type: Phaser.AUTO,
	parent: 'game',
	width: 640,
	height: 360,
	backgroundColor: '#1a2440',
	scale: {
		mode: Phaser.Scale.FIT,
		autoCenter: Phaser.Scale.CENTER_BOTH,
	},
	scene: {
		create: function(this: Phaser.Scene) {
			const player = this.add.rectangle(320, 180, 36, 36, 0x85efbf);
			this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
				this.tweens.killTweensOf(player);
				this.tweens.add({
					targets: player,
					x: Phaser.Math.Clamp(pointer.x, 18, this.scale.width - 18),
					y: Phaser.Math.Clamp(pointer.y, 18, this.scale.height - 18),
					duration: 220,
					ease: 'Quad.easeOut',
				});
			});
		},
	},
});

const dispose = function(event: PageTransitionEvent): void {
	if (event.persisted) return;
	window.removeEventListener('pagehide', dispose);
	game.destroy(true);
};

window.addEventListener('pagehide', dispose);
