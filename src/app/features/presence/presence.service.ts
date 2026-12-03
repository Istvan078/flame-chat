import { inject, Injectable } from '@angular/core';
import { AngularFireDatabase } from '@angular/fire/compat/database';
import firebase from 'firebase/compat/app';
import 'firebase/compat/database';
import { distinctUntilChanged, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class PresenceService {
  private readonly database = inject(AngularFireDatabase).database;

  private uid: string | null = null;

  private connectedRef?: firebase.database.Reference;
  private connectedListener?: (
    snapshot: firebase.database.DataSnapshot,
  ) => void;
  private activeConnection?: firebase.database.Reference;
  private readonly connections = new Set<firebase.database.Reference>();

  async start(uid: string): Promise<void> {
    if (!uid || this.uid === uid) return;
    if (this.uid) throw new Error('Stop the previous presence session first.');
    this.uid = uid;

    // this path is a special path controlled by firebase
    // it shows the clients RTDB connection status
    this.connectedRef = this.database.ref('.info/connected');

    this.connectedListener = snapshot => {
      if (snapshot.val() !== true) {
        const previous = this.activeConnection;
        this.activeConnection = undefined;
        if (previous) void this.removeConnection(previous).catch(Error);

        return;
      }
      if (this.activeConnection) return;
      void this.registerConnection(uid).catch(Error);
    };

    this.connectedRef.on('value', this.connectedListener);

    const connection = this.database.ref(`presence/${uid}/connections`).push();

    await connection.onDisconnect().remove();

    if (this.uid !== uid || this.activeConnection !== connection) return;

    await connection.set(true);
  }

  private async registerConnection(uid: string): Promise<void> {
    const connection = this.database.ref(`presence/${uid}/connections`).push();
    this.activeConnection = connection;
    this.connections.add(connection);

    try {
      await connection.onDisconnect().remove();
      if (this.uid !== uid || this.activeConnection !== connection) return;
      await connection.set(true);
    } catch (err) {
      if (this.activeConnection === connection)
        this.activeConnection = undefined;
      await this.removeConnection(connection);
      throw err;
    }
  }

  private async removeConnection(
    connection: firebase.database.Reference,
  ): Promise<void> {
    await connection.remove();
    this.connections.delete(connection);
  }

  async stop(): Promise<void> {
    if (this.connectedRef && this.connectedListener) {
      this.connectedRef.off('value', this.connectedListener);
    }

    this.uid = null;
    this.connectedRef = undefined;
    this.connectedListener = undefined;
    this.activeConnection = undefined;

    const connections = [...this.connections];
    this.connections.clear();

    await Promise.all(
      connections.map(connection => this.removeConnection(connection)),
    );
  }

  watchOnline(uid: string): Observable<boolean> {
    return new Observable<boolean>(observer => {
      const ref = this.database.ref(`presence/${uid}/connections`);
      const listener = (snapshot: firebase.database.DataSnapshot) => {
        observer.next(snapshot.exists());
      };
      ref.on('value', listener, err => observer.error(err));

      return () => ref.off('value', listener);
    }).pipe(distinctUntilChanged());
  }
}
