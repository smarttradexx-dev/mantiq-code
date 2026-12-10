import { runToEnd } from '../js/core/interpreter.js';

const py = `def factorial(n):
    if n <= 1:
        return 1
    return n * factorial(n - 1)

def fib(n):
    if n < 2:
        return n
    return fib(n - 1) + fib(n - 2)

def binary_search(items, target):
    low = 0
    high = len(items) - 1
    while low <= high:
        mid = (low + high) // 2
        if items[mid] == target:
            return mid
        elif items[mid] < target:
            low = mid + 1
        else:
            high = mid - 1
    return -1

def bubble_sort(items):
    n = len(items)
    for i in range(n):
        for j in range(0, n - i - 1):
            if items[j] > items[j + 1]:
                temp = items[j]
                items[j] = items[j + 1]
                items[j + 1] = temp
    return items

print(factorial(5))
print(fib(10))
data = [1, 3, 5, 7, 9, 11]
print(binary_search(data, 7))
print(binary_search(data, 4))
print(bubble_sort([5, 2, 9, 1, 7]))
`;

const js = `function factorial(n) {
  if (n <= 1) {
    return 1;
  }
  return n * factorial(n - 1);
}

function fib(n) {
  if (n < 2) {
    return n;
  }
  return fib(n - 1) + fib(n - 2);
}

function binarySearch(items, target) {
  let low = 0;
  let high = items.length - 1;
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    if (items[mid] === target) {
      return mid;
    } else if (items[mid] < target) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return -1;
}

function bubbleSort(items) {
  const n = items.length;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n - i - 1; j++) {
      if (items[j] > items[j + 1]) {
        const temp = items[j];
        items[j] = items[j + 1];
        items[j + 1] = temp;
      }
    }
  }
  return items;
}

console.log(factorial(5));
console.log(fib(10));
const data = [1, 3, 5, 7, 9, 11];
console.log(binarySearch(data, 7));
console.log(binarySearch(data, 4));
console.log(bubbleSort([5, 2, 9, 1, 7]));
`;

for (const [lang, src] of [['python', py], ['javascript', js]]) {
  const r = runToEnd(src, lang);
  console.log('=== ' + lang + ' ' + (r.ok ? 'OK (' + r.steps + ')' : 'FAIL: ' + r.error));
  console.log((r.output || []).join(' | '));
}
