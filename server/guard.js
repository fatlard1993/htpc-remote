import { hostname } from 'os';

import Log from '@vanilla-bean/log';

const log = new Log({ tag: 'htpc-remote' });

const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;
const machine = hostname().split('.')[0].toLowerCase();

const hostOf = header => {
	const host = String(header ?? '').toLowerCase();

	if (host.startsWith('[')) return host.slice(0, host.indexOf(']') + 1);

	return host.split(':')[0];
};

// A name for this machine: an address, localhost, its own hostname under any local suffix (htpc, htpc.local, htpc.lan),
// or one of `names`, as a reverse proxy in front of it serves it under (remote.home).
// A rebound DNS name (a site's own domain pointed at this address) is none of these.
export const foreignHost = (request, names = []) => {
	const host = hostOf(request.headers.get('host'));

	if (IPV4.test(host) || host.startsWith('[') || host === 'localhost') return false;

	if (names.some(name => name.toLowerCase() === host)) return false;

	return host.split('.')[0] !== machine;
};

// Runs a socket message's control, if it names one: malformed messages and anything that isn't control's own
// function (__proto__, constructor, a value) are dropped
export const handleMessage = (control, buffer, { simulate } = {}) => {
	let parsed;

	try {
		parsed = JSON.parse(buffer);
	} catch {
		return false;
	}

	const { message, payload = {} } = parsed ?? {};

	if (typeof message !== 'string' || !Object.hasOwn(control, message) || typeof control[message] !== 'function') {
		return false;
	}

	if (simulate) {
		log('SIMULATE', { message, payload });

		return true;
	}

	if (process.env.NODE_ENV === 'development') log({ message, payload });

	try {
		control[message](payload);
	} catch (error) {
		log.error(error);
	}

	return true;
};
