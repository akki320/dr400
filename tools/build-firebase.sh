#!/bin/sh
# Baut vendor/firebase.min.js (nur die benutzten Teile). Aufruf: sh tools/build-firebase.sh
set -e
root=$(cd "$(dirname "$0")/.." && pwd); tmp=$(mktemp -d); cd "$tmp"
npm init -y >/dev/null; npm i firebase@13.5.1 esbuild
cat > entry.js <<'X'
export {initializeApp} from 'firebase/app';
export {initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,onAuthStateChanged,signInWithEmailAndPassword,sendPasswordResetEmail,signOut,connectAuthEmulator} from 'firebase/auth';
export {getFirestore,collection,doc,getDocs,runTransaction,query,orderBy,limit,serverTimestamp,connectFirestoreEmulator} from 'firebase/firestore/lite';
X
npx esbuild entry.js --bundle --minify --format=iife --global-name=FB --target=safari15 --legal-comments=none --outfile="$root/vendor/firebase.min.js"
