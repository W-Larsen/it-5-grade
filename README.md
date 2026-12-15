# IT-курс для 5 класу

Додатковий курс IT для одного учня (10 років, 5 клас): інтерактивні уроки українською про те, як влаштовані інтернет, комп'ютери й програми, плюс перші кроки в програмуванні. Раз на тиждень, 35–45 хв, iPad.

**Сайт курсу:** https://w-larsen.github.io/it-5-grade/

## Уроки

| # | Урок | Сторінка | Для вчителя |
|---|---|---|---|
| 1 | Подорож Біта: як працює інтернет | [`lesson-01-internet/`](lesson-01-internet/index.html) · [онлайн](https://w-larsen.github.io/it-5-grade/lesson-01-internet/) | [конспект](lesson-01-internet/teacher-notes.md) · теорія `.docx` |
| 2 | Біт у процесорі | [`lesson-02-processor/`](lesson-02-processor/index.html) · [онлайн](https://w-larsen.github.io/it-5-grade/lesson-02-processor/) | [конспект](lesson-02-processor/teacher-notes.md) · теорія `.docx` |
| 3 | Біт у циклі | [`lesson-03-loops/`](lesson-03-loops/index.html) · [онлайн](https://w-larsen.github.io/it-5-grade/lesson-03-loops/) | [конспект](lesson-03-loops/teacher-notes.md) · [теорія `.docx`](lesson-03-loops/Урок-3-теорія-для-вчителя.docx) |
| 4 | Біт на роздоріжжі | [`lesson-04-conditions/`](lesson-04-conditions/index.html) · [онлайн](https://w-larsen.github.io/it-5-grade/lesson-04-conditions/) | [конспект](lesson-04-conditions/teacher-notes.md) · [теорія `.docx`](lesson-04-conditions/Урок-4-теорія-для-вчителя.docx) |
| 5 | Біт і нейрони (штучний інтелект) | [`lesson-05-ai/`](lesson-05-ai/index.html) · [онлайн](https://w-larsen.github.io/it-5-grade/lesson-05-ai/) | [конспект](lesson-05-ai/teacher-notes.md) · [теорія `.docx`](lesson-05-ai/Урок-5-теорія-для-вчителя.docx) |
| 6 | Біт виходить на сцену (знайомство зі Scratch) | [`lesson-06-scratch/`](lesson-06-scratch/index.html) · [онлайн](https://w-larsen.github.io/it-5-grade/lesson-06-scratch/) | [конспект](lesson-06-scratch/teacher-notes.md) · [гайд по Scratch](lesson-06-scratch/scratch-guide.md) · [теорія `.docx`](lesson-06-scratch/Урок-6-теорія-для-вчителя.docx) |
| 7 | Біт відбиває м'ячик (перша гра в Scratch + фінал семестру) | [`lesson-07-game/`](lesson-07-game/index.html) · [онлайн](https://w-larsen.github.io/it-5-grade/lesson-07-game/) | [конспект](lesson-07-game/teacher-notes.md) · [гайд по Scratch](lesson-07-game/scratch-guide.md) · [теорія `.docx`](lesson-07-game/Урок-7-теорія-для-вчителя.docx) |
| — | Біт-програміст · Всі рівні | [`game/`](game/index.html) · [онлайн](https://w-larsen.github.io/it-5-grade/game/) | — |

## Структура

```
site/index.html          головна сторінка курсу
shared/deck/             каркас презентацій для уроків 2+ (deck.css, deck.js)
shared/bit-game/         гра «Біт-програміст»: engine.js (логіка), bit-game.js (компонент), levels-*.js (рівні)
shared/doodle/           навчена нейронка уроку 5: doodle-net.js (вгадування), model.js (ваги), gallery.js (приклади)
game/index.html          сторінка «Всі рівні»
tools/                   тести рушія, перевірка рівнів, збірка сайту (build-site.py); tools/doodle/ — завантаження даних і навчання нейронки; tools/scratch/ — файли Scratch уроків 6–7 і скріншоти гайдів
serve.cmd                локальний перегляд сайту: збірка + сервер на http://localhost:8080/
lesson-NN-<тема>/        урок: index.html (тіло сторінки), teacher-notes.md, теорія .docx, assets/ (файли для завантаження)
docs/specs/              дизайн-специфікації та журнали рішень
docs/plans/              плани реалізації
course-plan.md           план курсу
CLAUDE.md                правила проєкту
```

## Деплой

Автоматичний на GitHub Pages: кожен пуш у `main` запускає [`.github/workflows/pages.yml`](.github/workflows/pages.yml). Головна — `site/index.html`; кожна тека `lesson-*/index.html` стає окремою сторінкою (workflow додає `<!doctype>` і `<head>`).

Запасний варіант на уроці — відкрити `lesson-*/index.html` локально.

## Документи

- [План курсу](course-plan.md)
- [Spec: курс + урок 1](docs/specs/2026-10-13-course-and-lesson-01-internet.md)
- [Spec: урок 2 + гра «Біт-програміст»](docs/specs/2026-10-20-lesson-02-bit-processor.md) · [план реалізації](docs/plans/2026-10-20-lesson-02-bit-processor.md)
- [Spec: урок 3 «Біт у циклі»](docs/specs/2026-10-27-lesson-03-loops.md) · [план реалізації](docs/plans/2026-10-27-lesson-03-loops.md)
- [Spec: урок 4 «Біт на роздоріжжі»](docs/specs/2026-11-17-lesson-04-conditions.md) · [план реалізації](docs/plans/2026-11-17-lesson-04-conditions.md)
- [Spec: урок 5 «Біт і нейрони»](docs/specs/2026-12-01-lesson-05-ai.md)
- [Spec: урок 6 «Біт виходить на сцену»](docs/specs/2026-12-08-lesson-06-scratch.md)
- [Spec: урок 7 «Біт відбиває м'ячик»](docs/specs/2026-12-15-lesson-07-game.md)

## Подяки

Нейронка уроку 5 навчена на відкритому наборі малюнків [Quick, Draw!](https://github.com/googlecreativelab/quickdraw-dataset) (Google, ліцензія CC BY 4.0).
