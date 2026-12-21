import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import { Buyer, Order, ProductionEntry } from '../types/erp';

/**
 * Syncs core user-created records to Firestore when authenticated in Live mode.
 * Every write adheres strictly to firebase-blueprint.json fields and server timestamps.
 */
export async function saveBuyerToFirestore(
  buyer: Buyer,
  uid: string
): Promise<void> {
  const path = `buyers/${buyer.id}`;
  try {
    await setDoc(doc(db, 'buyers', buyer.id), {
      id: buyer.id,
      factoryId: buyer.factoryId,
      companyName: buyer.companyName.slice(0, 160),
      contactPerson: buyer.contactPerson.slice(0, 120),
      email: buyer.email.slice(0, 200),
      phone: buyer.phone.slice(0, 50),
      country: buyer.country.slice(0, 80),
      paymentTerms: buyer.paymentTerms.slice(0, 120),
      currency: buyer.currency,
      outstandingBalance: buyer.outstandingBalance,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveOrderToFirestore(
  order: Order,
  uid: string
): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    await setDoc(doc(db, 'orders', order.id), {
      id: order.id,
      factoryId: order.factoryId,
      orderCode: order.orderCode.slice(0, 60),
      buyerId: order.buyerId.slice(0, 128),
      buyerName: order.buyerName.slice(0, 160),
      poNumber: order.poNumber.slice(0, 80),
      styleNumber: order.styleNumber.slice(0, 80),
      category: order.category.slice(0, 80),
      quantity: order.quantity,
      unitPrice: order.unitPrice,
      currency: order.currency,
      totalValue: order.totalValue,
      orderDate: order.orderDate.slice(0, 30),
      shipmentDate: order.shipmentDate.slice(0, 30),
      status: order.status,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveProductionEntryToFirestore(
  entry: ProductionEntry,
  uid: string
): Promise<void> {
  const path = `production_entries/${entry.id}`;
  try {
    await setDoc(doc(db, 'production_entries', entry.id), {
      id: entry.id,
      factoryId: entry.factoryId,
      orderId: entry.orderId,
      department: entry.department,
      lineName: entry.lineName.slice(0, 60),
      shift: entry.shift.slice(0, 40),
      date: entry.date.slice(0, 30),
      targetQty: entry.targetQty,
      actualQty: entry.actualQty,
      rejectQty: entry.rejectQty,
      alterQty: entry.alterQty,
      reworkQty: entry.reworkQty,
      goodQty: entry.goodQty,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function ensureUserProfileInFirestore(params: {
  uid: string;
  displayName: string;
  email: string;
  factoryId: string;
}): Promise<void> {
  try {
    await setDoc(
      doc(db, 'users', params.uid),
      {
        uid: params.uid,
        displayName: params.displayName.slice(0, 120) || 'ERP User',
        email: params.email.slice(0, 200),
        role: params.email === 'dihanmdzunnurain@gmail.com' ? 'Super Admin' : 'Data Entry Operator',
        factoryId: params.factoryId,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch {
    // Profile may already exist with locked role; safe to continue
  }
}

export async function fetchScopedCollectionCount(
  collectionName: string,
  factoryId: string
): Promise<number> {
  try {
    const q = query(
      collection(db, collectionName),
      where('factoryId', '==', factoryId),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.size;
  } catch {
    return 0;
  }
}

export async function saveFactoryDocToFirestore(
  collectionName: string,
  docId: string,
  factoryId: string,
  uid: string,
  payload: Record<string, unknown>
): Promise<void> {
  const path = `${collectionName}/${docId}`;
  try {
    await setDoc(
      doc(db, collectionName, docId),
      {
        ...payload,
        id: docId,
        factoryId,
        createdBy: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveJournalEntryToFirestore(
  entry: {
    id: string;
    factoryId: string;
    voucherNo: string;
    date: string;
    totalDebit: number;
    totalCredit: number;
    status: string;
  },
  uid: string
): Promise<void> {
  const path = `journal_entries/${entry.id}`;
  try {
    await setDoc(doc(db, 'journal_entries', entry.id), {
      id: entry.id,
      factoryId: entry.factoryId,
      voucherNo: entry.voucherNo.slice(0, 60),
      date: entry.date.slice(0, 30),
      totalDebit: entry.totalDebit,
      totalCredit: entry.totalCredit,
      status: entry.status,
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function appendAuditLogToFirestore(params: {
  id: string;
  factoryId: string;
  actorUid: string;
  action: string;
  entity: string;
}): Promise<void> {
  const path = `audit_logs/${params.id}`;
  try {
    await setDoc(doc(db, 'audit_logs', params.id), {
      id: params.id,
      factoryId: params.factoryId,
      actorUid: params.actorUid,
      action: params.action.slice(0, 120),
      entity: params.entity.slice(0, 80),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit mirror; keep UI resilient when offline
  }
}
