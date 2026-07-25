from pathlib import Path

path = Path(
    r"D:\Projet Xr tech\Monetq_flow_CRM\frontend\src\portals\commercial\dashboard\CommercialDashboardPage.tsx"
)
text = path.read_text(encoding="utf-8")

start_marker = "            <div className={styles.modalBody}>"
end_marker = "            <section className={styles.historySection}>"

start = text.index(start_marker)
end = text.index(end_marker)
old_block = text[start:end]

marker = "commentsSection"
first_idx = old_block.index(marker)
second_idx = old_block.index(marker, first_idx + 1)

# Walk back from second_idx to find section start and wrapper
section_start = old_block.rfind("<section", 0, second_idx)
wrapper_start = old_block.rfind('<div className={styles.modalMain}>', 0, section_start)
comments_end = old_block.index("</div>", old_block.index("</section>", second_idx)) + len(
    "</div>"
)
comments_block = old_block[wrapper_start:comments_end]

score_start = old_block.index('<section className={styles.modalScoreCard}>')
score_end = old_block.index("</section>", old_block.rindex("contactCard")) + len(
    "</section>"
)
score_block = old_block[score_start:score_end]

treatment_start = old_block.index("{selectedLead.treatment && (", second_idx)
treatment_end = old_block.index(")}", treatment_start) + len(")}")
treatment_block = old_block[treatment_start:treatment_end]

desc_start = old_block.index("descriptionSection")
desc_start = old_block.rfind("<section", 0, desc_start)
desc_end = old_block.index("</section>", desc_start) + len("</section>")
desc_block = old_block[desc_start:desc_end]

new_block = f"""{start_marker}
              <div className={{styles.modalMainColumn}}>
                <div className={{styles.modalMain}}>
{desc_block}
                </div>

{score_block}
              </div>

              <aside className={{styles.modalAside}}>
{comments_block}

                {treatment_block}
              </aside>
            </div>

"""

text = text[:start] + new_block + text[end:]
path.write_text(text, encoding="utf-8")
print("Done")
