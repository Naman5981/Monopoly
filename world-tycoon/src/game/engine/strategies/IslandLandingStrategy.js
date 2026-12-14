import { ITileLandingStrategy } from './ITileLandingStrategy.js';
import { detainPlayer } from '../detention.js';
import { concludeActionPhase } from '../turnCycle.js';

export class IslandLandingStrategy extends ITileLandingStrategy {
  async execute({ playerIdx }) {
    if (await detainPlayer(playerIdx, 'direct landing')) concludeActionPhase(false);
  }
}
