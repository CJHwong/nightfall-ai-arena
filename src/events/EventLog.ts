/**
 * Event log - append-only history of game events
 */

import type { GameEvent } from '../types/index.js';

/**
 * Append-only event log
 */
export class EventLog {
  private events: GameEvent[] = [];
  private listeners: Array<(event: GameEvent) => void> = [];

  /**
   * Append an event to the log
   */
  append(event: GameEvent): void {
    this.events.push(event);
    this.notifyListeners(event);
  }

  /**
   * Append multiple events
   */
  appendAll(events: readonly GameEvent[]): void {
    for (const event of events) {
      this.append(event);
    }
  }

  /**
   * Get all events
   */
  getAll(): readonly GameEvent[] {
    return [...this.events];
  }

  /**
   * Get events by type
   */
  getByType<T extends GameEvent['type']>(
    type: T
  ): readonly Extract<GameEvent, { type: T }>[] {
    return this.events.filter(
      (e): e is Extract<GameEvent, { type: T }> => e.type === type
    );
  }

  /**
   * Get events for a specific round
   */
  getByRound(round: number): readonly GameEvent[] {
    return this.events.filter(e => e.round === round);
  }

  /**
   * Get events since a timestamp
   */
  getSince(timestamp: number): readonly GameEvent[] {
    return this.events.filter(e => e.timestamp > timestamp);
  }

  /**
   * Get the most recent event
   */
  getLatest(): GameEvent | undefined {
    return this.events[this.events.length - 1];
  }

  /**
   * Get event count
   */
  count(): number {
    return this.events.length;
  }

  /**
   * Subscribe to new events
   */
  subscribe(listener: (event: GameEvent) => void): () => void {
    this.listeners.push(listener);
    return () => {
      const index = this.listeners.indexOf(listener);
      if (index !== -1) {
        this.listeners.splice(index, 1);
      }
    };
  }

  /**
   * Clear all events and listeners
   */
  clear(): void {
    this.events = [];
    this.listeners = [];
  }

  /**
   * Export events to JSON
   */
  toJSON(): string {
    return JSON.stringify(this.events, null, 2);
  }

  /**
   * Import events from JSON
   */
  fromJSON(json: string): void {
    const parsed = JSON.parse(json) as GameEvent[];
    this.events = parsed;
  }

  /**
   * Notify listeners of a new event
   */
  private notifyListeners(event: GameEvent): void {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch {
        // Ignore listener errors
      }
    }
  }
}

/**
 * Create a new event log
 */
export function createEventLog(): EventLog {
  return new EventLog();
}
