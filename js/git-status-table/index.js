// index.js

// https://nodejs.org/api/child_process.html
const { exec } = require('node:child_process'); // CJS
// import { exec } from 'node:child_process'; // ESM
// For ESM, set "type": "module" in package.json
// https://github.com/Automattic/cli-table
const Table = require('cli-table');
// https://github.com/Marak/colors.js
// const colors = require('cli-table/node_modules/colors');
const colors = require('colors');
// https://github.com/omnidan/node-emoji
const emoji = require('node-emoji');
// import * as emoji from 'node-emoji'
// var async = require('async');

// Regex to parse the output of 'git branch -av'
const CHUNK_RE = /^([* ]) (\S+)\s+([0-9a-f]+) (.+)$/;
const REMOTE_RE = /^remotes\/([\w.\-]+)\/([\w.\-]+)/;

var msglen = 30; // 21;

var branches = {}; // hash of local branch names[1], no values
var remotes = {};  // hash of remote names[2], no values
var meta = {};     // hash to look up git metadata by 'remote,branch'[3]

// Functions:-----------------------------------------

function format(meta, local, prev) {
  var out = [];
  if (local === meta.sha) {
    // This column/repo branch head sha is same as local one (1st column)
    out.push('✔ '.green);
    // Use ANSI escape codes to color the text green
    // \x1b[32m sets green text, \x1b[0m resets
    // console.log('\x1b[32m✓\x1b[0m Success');
    // console.log('\x1b[32m\u2714\x1b[0m Success');
  } else {
    out.push(meta.sha);
    // Optionally show commit message unless it's the same as prev column
    if (msglen && (prev !== meta.sha)) {
      out.push(meta.msg.slice(0, msglen).grey);
    }
  }
  return out.join(' ');
}

function getMeta(repo, branch) {
  return meta[[repo, branch].join()];
}

function map(remotes, branches) {
  // console.log('map...');
  // console.log('remotes: ', remotes, ' , branches: ', branches);

  var title = ['branch'].concat(remotes),
      style = {compact: true, 'padding-left': 1, 'padding-right': 2},
      table = new Table({head: title, style: style}),
      blank = {sha: '', msg: ''};

  function perBranch(branch) {
    var localmeta = getMeta('local', branch) || blank,
        star = localmeta.star ? ' ' + localmeta.star : '',
        row = [branch + star.blue],
        lsha = '', // local, for ✔
        psha = ''; // previous, for optional msg dedupe

    function perRow(remote) {
      var head = getMeta(remote, branch) || blank;
      row.push(format(head, lsha, psha));
      if (!lsha) {
        lsha = localmeta.sha;
      }
      psha = head.sha;
    }

    remotes.forEach(perRow);
    table.push(row);
  }

  branches.forEach(perBranch);
  return table;
}

function index(star, ref, sha, msg) {
  // console.log('index...');
  // console.log('star: ', star, 'ref: ', ref, 'sha: ', sha, 'msg: ', msg);

  var branch,
      remote,
      parts = ref.match(REMOTE_RE);

  if (parts) {
    remote = parts[1];
    branch = parts[2];
  } else {
    remote = 'local';
    branch = ref;
    branches[ref] = null; // local branches
  }

  if (!remotes.hasOwnProperty(remote)) {
    remotes[remote] = null; // index all remotes
  }

  meta[[remote, branch].join()] = {star: star, sha: emoji.emojify(sha), msg: emoji.emojify(msg)};
}

// Callback for exec() to process the output of 'git branch -av'
function chunk(err, stdout, stderr) {
  // console.log('chunk...');
  // console.log(`err: ${err}`);
  // console.log('stdout: ', stdout);
  // console.log('stderr: ', stderr);

  if (err) {
    console.error(stderr);
    return process.exit(err.code);
  }

  stdout.split('\n').forEach(function (str) {
    var parts = str.match(CHUNK_RE);
    if (parts) {
      // console.log('parts: ', parts);
      index(
        emoji.emojify(parts[1].trim()),
        emoji.emojify(parts[2]),
        emoji.emojify(parts[3]),
        emoji.emojify(parts[4])
      );
    }
  });

  var output = map(Object.keys(remotes), Object.keys(branches)).toString();
  console.log(output);
}

// Main Logic:----------------------------------------

// console.log('index.js')

/*
exec('git branch -av', (error, stdout, stderr) => {
  if (error) {
    console.error(`exec error: ${error}`);
    return;
  }
  console.log(`stdout: ${stdout}`);
  console.error(`stderr: ${stderr}`);
});
*/

exec('git branch -av', chunk);
